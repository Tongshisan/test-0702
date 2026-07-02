/**
 * LocationCompactModal — Single-modal location add/edit for Rig Hub
 *
 * Uses real Open-Meteo ERA5 data (same pipeline as the wizard) for the solar preview.
 * No fake multipliers. No estimated sun hours. Real data fetched live.
 *
 * Tilt defaults: rig-type matrix (flush = 0°, cabin = lat-based, marine = 20°)
 * Azimuth defaults: hemisphere-aware (0° = North for SH, 180° = South for NH)
 * Autonomy: driven by usage pattern (Weekend / Week / Full-time)
 */

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import UnifiedLocationPicker, { type LocationResult } from "@/components/feature/UnifiedLocationPicker";
import { type OffGridSystem, type LocationProfile, generateId } from "@/lib/systemData";
import { useWizardRegionDetection } from "@/hooks/useWizardRegionDetection";
import { fetchSolarProfile, getWorstMonthInSeasons, type SolarProfile } from "@/lib/solarApi";
import { useIsMobile } from "@/hooks/useMediaQuery";
import RegionalThemeConsentBanner, { getSuggestedPaletteForLocation, shouldPromptThemeChange } from "@/components/feature/RegionalThemeConsentBanner";

/* ── Palette ─────────────────────────────────────────────────────────────── */
const P = {
  bg: "var(--color-card)",
  surface: "var(--color-surface-alt)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "var(--color-primary)",
  aSoft: "color-mix(in srgb, var(--color-primary) 6%, transparent)",
  ok: "var(--color-success)",
  okBg: "color-mix(in srgb, var(--color-success) 8%, transparent)",
  warn: "var(--color-warning)",
  warnBg: "color-mix(in srgb, var(--color-warning) 8%, transparent)",
  learn: "var(--color-learn)",
  critical: "var(--color-danger)",
};

/* ── Types ───────────────────────────────────────────────────────────────── */
interface SmartDefaults {
  tilt: number;
  seasons: string[];
  autonomyDays: number;
  shadeRisk: "low" | "medium" | "high";
  explanation: string;
  tiltExplanation: string;
  seasonExplanation: string;
  autonomyExplanation: string;
}

interface Props {
  system: OffGridSystem;
  existingProfile: LocationProfile | null;
  existingNames: string[];
  onSave: (profile: LocationProfile, makeActive?: boolean) => void;
  onCancel: () => void;
  focusSeason?: string;
}

/* ── Season presets ──────────────────────────────────────────────────────── */
const SEASONS = [
  { key: "summer", label: "Summer", icon: "ri-sun-line", color: "var(--color-season-summer)", bgColor: "var(--color-season-summer-10)", borderColor: "var(--color-season-summer-20)" },
  { key: "autumn", label: "Autumn", icon: "ri-leaf-line", color: "var(--color-season-autumn)", bgColor: "var(--color-season-autumn-10)", borderColor: "var(--color-season-autumn-20)" },
  { key: "winter", label: "Winter", icon: "ri-snowflake-line", color: "var(--color-season-winter)", bgColor: "var(--color-season-winter-10)", borderColor: "var(--color-season-winter-20)" },
  { key: "spring", label: "Spring", icon: "ri-flower-line", color: "var(--color-season-spring)", bgColor: "var(--color-season-spring-10)", borderColor: "var(--color-season-spring-20)" },
];

const SHADE_OPTIONS: { value: "low" | "medium" | "high"; label: string; icon: string }[] = [
  { value: "low", label: "Low", icon: "ri-sun-line" },
  { value: "medium", label: "Medium", icon: "ri-cloud-line" },
  { value: "high", label: "High", icon: "ri-heavy-showers-line" },
];

const AUTONOMY_PRESETS = [1, 2, 3, 5, 7];

/* ── Usage pattern → autonomy days ─────────────────────────────────────── */
type UsagePattern = "weekend" | "week" | "fulltime" | "custom";

const USAGE_PATTERNS: { key: UsagePattern; label: string; sublabel: string; icon: string; days: number; isCustom?: boolean }[] = [
  { key: "weekend", label: "Weekend", sublabel: "1–2 day trips", icon: "ri-tent-line", days: 1 },
  { key: "week",    label: "Touring", sublabel: "5–7 day stretches", icon: "ri-route-line", days: 2 },
  { key: "fulltime", label: "Full-time", sublabel: "On the road full-time", icon: "ri-home-heart-line", days: 3 },
  { key: "custom",   label: "Custom",    sublabel: "Set your own",        icon: "ri-equalizer-line",   days: 2, isCustom: true },
];

/* ── Rig-type tilt matrix (same as wizard) ───────────────────────────────── */
const FLUSH_TYPES = new Set(["van", "rv", "caravan", "camper_trailer", "truck", "skoolie", "rooftop_tent"]);
const TILT_RACK_TYPES = new Set(["cabin", "shed"]);

function getRigTypeTilt(systemType: string, lat: number): number {
  const absLat = Math.abs(lat);
  const latBasedTilt = Math.min(45, Math.round(absLat));
  if (FLUSH_TYPES.has(systemType)) return 0;
  if (TILT_RACK_TYPES.has(systemType)) return latBasedTilt;
  if (systemType === "marine") return 20;
  return Math.min(15, latBasedTilt);
}

/* ── Helpers ─────────────────────────────────────────────────────────────── */
function suggestNames(locationName: string, selectedSeasons: string[], existingNames: string[]): string[] {
  const suggestions: string[] = [];
  const place = locationName.split(",")[0].trim();
  const seasonLabel = selectedSeasons.length === 4
    ? "Year-Round"
    : selectedSeasons.length === 1
      ? selectedSeasons[0].charAt(0).toUpperCase() + selectedSeasons[0].slice(1)
      : selectedSeasons.length === 2
        ? selectedSeasons.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(" & ")
        : "Multi-Season";
  if (place) {
    suggestions.push(`${place} — ${seasonLabel}`, `${place} ${seasonLabel}`, place);
  }
  suggestions.push("Home Base", "Primary Location", "Main Location", "Travelling");
  const used = new Set(existingNames.map((n) => n.toLowerCase()));
  const seen = new Set<string>();
  return suggestions.filter((s) => {
    const key = s.toLowerCase();
    if (used.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 3);
}

/** Derive per-season PSH from a real SolarProfile (worst month in season) */
function getSeasonPshFromProfile(profile: SolarProfile, isNorthern: boolean): Record<string, number> {
  const result: Record<string, number> = {};
  for (const s of ["summer", "autumn", "winter", "spring"]) {
    const worst = getWorstMonthInSeasons(profile, [s]);
    if (worst) result[s] = worst.psh;
  }
  return result;
}

/** Guess usage pattern from existing autonomyDays (for edit mode pre-fill) */
function patternFromDays(days: number): UsagePattern {
  const match = USAGE_PATTERNS.find((p) => !p.isCustom && p.days === days);
  if (match) return match.key;
  return "custom";
}

/* ── Component ───────────────────────────────────────────────────────────── */
export default function LocationCompactModal({ system, existingProfile, existingNames, onSave, onCancel, focusSeason }: Props) {
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const { showToast } = useToast();
  const detection = useWizardRegionDetection();
  const isEditing = !!existingProfile;
  const isMobile = useIsMobile();

  // ── Form state ─────────────────────────────────────────────────────────
  const [selectedLocation, setSelectedLocation] = useState<LocationResult | null>(null);
  const [name, setName] = useState(existingProfile?.name ?? "");
  const [selectedSeasons, setSelectedSeasons] = useState<string[]>(existingProfile?.selectedSeasons ?? []);
  const [shadeRisk, setShadeRisk] = useState<"low" | "medium" | "high">(existingProfile?.shadeRisk ?? "medium");
  const [autonomyDays, setAutonomyDays] = useState(existingProfile?.autonomyDays ?? 2);
  const [usagePattern, setUsagePattern] = useState<UsagePattern>(
    patternFromDays(existingProfile?.autonomyDays ?? 2)
  );
  // Per-season usage patterns & custom day overrides
  const [seasonalPatterns, setSeasonalPatterns] = useState<Record<string, UsagePattern>>(() => {
    const sa = (existingProfile as LocationProfile & { seasonalAutonomy?: Record<string, number> })?.seasonalAutonomy;
    return Object.fromEntries(SEASONS.map((s) => [s.key, patternFromDays(sa?.[s.key] ?? existingProfile?.autonomyDays ?? 2)]));
  });
  const [seasonalCustomDays, setSeasonalCustomDays] = useState<Record<string, number>>(() => {
    const sa = (existingProfile as LocationProfile & { seasonalAutonomy?: Record<string, number> })?.seasonalAutonomy;
    return Object.fromEntries(SEASONS.map((s) => [s.key, sa?.[s.key] ?? existingProfile?.autonomyDays ?? 2]));
  });
  const [tilt, setTilt] = useState(existingProfile?.tilt ?? 0);
  const [roofDirection, setRoofDirection] = useState(existingProfile?.roofDirection ?? 0);
  const [saving, setSaving] = useState(false);
  // Make active toggle (only shown when creating a new location)
  const [makeActive, setMakeActive] = useState(false);
  // Post-save theme consent state
  const [showThemeConsent, setShowThemeConsent] = useState(false);
  const [themeSuggestionId, setThemeSuggestionId] = useState<string | null>(null);
  const [themeRegionLabel, setThemeRegionLabel] = useState<string>("");

  // ── Solar preview state (real ERA5) ───────────────────────────────────
  const [solarProfile, setSolarProfile] = useState<SolarProfile | null>(null);
  const [solarLoading, setSolarLoading] = useState(false);
  const [seasonPsh, setSeasonPsh] = useState<Record<string, number>>({});

  // ── AI defaults state ──────────────────────────────────────────────────
  const [smartDefaults, setSmartDefaults] = useState<SmartDefaults | null>(null);
  const [smartDefaultsLoading, setSmartDefaultsLoading] = useState(false);
  // ── Name suggestions ───────────────────────────────────────────────────
  const nameSuggestions = useMemo(() => {
    const locationName = selectedLocation?.name ?? existingProfile?.locationName ?? "";
    return suggestNames(locationName, selectedSeasons, existingNames);
  }, [selectedLocation, existingProfile, selectedSeasons, existingNames]);

  // ── Pre-fill when editing ─────────────────────────────────────────────
  useEffect(() => {
    if (existingProfile && existingProfile.lat && existingProfile.lon) {
      setSelectedLocation({
        name: existingProfile.locationName || existingProfile.name,
        lat: existingProfile.lat,
        lon: existingProfile.lon,
        country: existingProfile.country ?? undefined,
      });
    }
  }, [existingProfile]);

  // ── Fetch real ERA5 solar profile ─────────────────────────────────────
  const fetchSolar = useCallback(async (loc: LocationResult, panelTilt: number, azimuth: number) => {
    setSolarLoading(true);
    try {
      const profile = await fetchSolarProfile(loc.lat, loc.lon, panelTilt, azimuth);
      setSolarProfile(profile);
      const pshMap = getSeasonPshFromProfile(profile, profile.isNorthernHemisphere);
      setSeasonPsh(pshMap);
    } catch {
      setSolarProfile(null);
      setSeasonPsh({});
    }
    setSolarLoading(false);
  }, []);

  // ── Fetch AI smart defaults when location changes ─────────────────────
  const fetchSmartDefaults = useCallback(async (loc: LocationResult) => {
    setSmartDefaultsLoading(true);
    try {
      const { data } = await supabase.functions.invoke("location-smart-defaults", {
        body: {
          mode: "defaults",
          locationName: loc.name,
          lat: loc.lat,
          lon: loc.lon,
          country: loc.country ?? null,
          systemType: system.type,
          systemName: system.name,
        },
      });
      if (data && typeof data.tilt === "number") {
        setSmartDefaults(data as SmartDefaults);
        if (!isEditing) {
          // AI overrides only if not editing — but tilt/azimuth use rig-type defaults first
          setSelectedSeasons(data.seasons ?? []);
          setShadeRisk(data.shadeRisk ?? "medium");
          const aiAutonomy = data.autonomyDays ?? 2;
          setAutonomyDays(aiAutonomy);
          setUsagePattern(patternFromDays(aiAutonomy));
        }
      }
    } catch {
      // Silently fail — rig-type defaults are already applied
    }
    setSmartDefaultsLoading(false);
  }, [system.type, system.name, isEditing]);

  // ── Main effect: apply rig-type defaults + fetch ERA5 when location picked
  useEffect(() => {
    if (!selectedLocation) return;

    const isNewLocation = !existingProfile || selectedLocation.name !== existingProfile.locationName;
    if (isNewLocation && !isEditing) {
      // Apply rig-type tilt default
      const rigTilt = getRigTypeTilt(system.type ?? "van", selectedLocation.lat);
      setTilt(rigTilt);
      // Apply hemisphere-aware azimuth default
      const optAz = selectedLocation.lat >= 0 ? 180 : 0;
      setRoofDirection(optAz);
      // Fetch ERA5 with those defaults
      fetchSolar(selectedLocation, rigTilt, optAz);
      // Fetch AI smart defaults
      fetchSmartDefaults(selectedLocation);
    } else if (isEditing && selectedLocation) {
      // Editing: fetch ERA5 with current tilt/azimuth
      fetchSolar(selectedLocation, tilt, roofDirection);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLocation]);

  // ── Re-fetch ERA5 when tilt/azimuth changes (live preview update) ─────
  const handleTiltChange = useCallback((newTilt: number) => {
    setTilt(newTilt);
    if (selectedLocation) {
      fetchSolar(selectedLocation, newTilt, roofDirection);
    }
  }, [selectedLocation, roofDirection, fetchSolar]);

  const handleAzimuthChange = useCallback((newAz: number) => {
    setRoofDirection(newAz);
    if (selectedLocation) {
      fetchSolar(selectedLocation, tilt, newAz);
    }
  }, [selectedLocation, tilt, fetchSolar]);

  // ── Auto-name when adding ─────────────────────────────────────────────
  useEffect(() => {
    if (!isEditing && selectedLocation && !name) {
      const suggestions = suggestNames(selectedLocation.name, selectedSeasons, existingNames);
      if (suggestions[0]) setName(suggestions[0]);
    }
  }, [isEditing, selectedLocation, selectedSeasons, existingNames, name]);

  // ── Usage pattern handler ─────────────────────────────────────────────
  const handleUsagePattern = (pattern: UsagePattern) => {
    setUsagePattern(pattern);
    const preset = USAGE_PATTERNS.find((p) => p.key === pattern);
    if (!preset?.isCustom) {
      setAutonomyDays(preset?.days ?? 2);
    }
  };

  // ── Per-season pattern handler ────────────────────────────────────────
  const handleSeasonPattern = (seasonKey: string, pattern: UsagePattern) => {
    setSeasonalPatterns((prev) => ({ ...prev, [seasonKey]: pattern }));
    if (pattern !== "custom") {
      const days = USAGE_PATTERNS.find((p) => p.key === pattern)?.days ?? 2;
      setSeasonalCustomDays((prev) => ({ ...prev, [seasonKey]: days }));
    }
  };

  // ── Derived per-season autonomy ───────────────────────────────────────
  const seasonalAutonomy = useMemo(() => {
    return Object.fromEntries(
      selectedSeasons.map((s) => {
        const p = seasonalPatterns[s] ?? "week";
        if (p === "custom") return [s, Math.max(1, Math.min(14, seasonalCustomDays[s] ?? 2))];
        return [s, USAGE_PATTERNS.find((u) => u.key === p)?.days ?? 2];
      })
    );
  }, [seasonalPatterns, seasonalCustomDays, selectedSeasons]);

  // ── Season toggle ─────────────────────────────────────────────────────
  const toggleSeason = (key: string) => {
    setSelectedSeasons((prev) =>
      prev.includes(key) ? prev.filter((s) => s !== key) : [...prev, key]
    );
  };

  // ── Save ──────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!selectedLocation) { showToast("Select a location first", "error"); return; }
    if (!name.trim()) { showToast("Give this location a name", "error"); return; }
    if (selectedSeasons.length === 0) { showToast("Select at least one season", "error"); return; }

    setSaving(true);
    const now = new Date().toISOString();

    // Best available sun hours for the profile (worst month across selected seasons, or annual avg)
    const avgSun = (() => {
      if (solarProfile && selectedSeasons.length > 0) {
        const worst = getWorstMonthInSeasons(solarProfile, selectedSeasons);
        return worst?.psh ?? solarProfile.annualAvgPsh;
      }
      return 4.0;
    })();

    // Build monthly PSH array (index 0=Jan..11=Dec) from ERA5 solarProfile
    const monthlyPshArr: number[] | null = solarProfile
      ? (() => {
          const arr = new Array(12).fill(0);
          for (const m of solarProfile.monthly) {
            arr[m.month - 1] = m.psh;
          }
          return arr;
        })()
      : null;

    const profile: LocationProfile = {
      id: existingProfile?.id ?? generateId("loc"),
      systemId: system.id,
      name: name.trim(),
      locationName: selectedLocation.name,
      lat: selectedLocation.lat,
      lon: selectedLocation.lon,
      country: selectedLocation.country ?? null,
      selectedSeasons,
      avgSunHours: avgSun,
      tilt,
      roofDirection,
      shadeRisk,
      selectedMount: existingProfile?.selectedMount ?? "roof",
      selectedCharging: existingProfile?.selectedCharging ?? [],
      installationZones: existingProfile?.installationZones ?? [],
      autonomyDays: selectedSeasons.length > 0
        ? Math.max(...selectedSeasons.map((s) => seasonalAutonomy[s] ?? 2), 1)
        : autonomyDays,
      // Per-season autonomy (new)
      ...(selectedSeasons.length > 0 && { seasonalAutonomy }),
      // Persist real ERA5 data so Loads page and Rig Hub can use it without re-fetching
      ...(Object.keys(seasonPsh).length > 0 && { seasonalPsh: seasonPsh }),
      ...(monthlyPshArr && { monthlyPsh: monthlyPshArr }),
      createdAt: existingProfile?.createdAt ?? now,
      updatedAt: now,
    };

    try {
      // Pass makeActive flag to parent — for create flow only
      await onSave(profile, !isEditing ? makeActive : undefined);

      // After save: if makeActive was toggled ON (or editing active profile), check theme
      const shouldCheckTheme = !isEditing ? makeActive : true;
      if (shouldCheckTheme && selectedLocation.country) {
        const suggestion = getSuggestedPaletteForLocation(selectedLocation.country, selectedLocation.name, selectedLocation.state);
        if (suggestion && shouldPromptThemeChange(suggestion.paletteId)) {
          setThemeSuggestionId(suggestion.paletteId);
          setThemeRegionLabel(suggestion.regionLabel);
          setShowThemeConsent(true);
          setSaving(false);
          return; // Stay open until theme consent is resolved
        }
      }
    } catch {
      showToast("Failed to save location", "error");
    }
    setSaving(false);
  };

  // ── Derived ─────────────────────────────────────────────────────────────
  const canSave = !!selectedLocation && name.trim().length > 0 && selectedSeasons.length > 0;

  // ── Theme consent: resolve then close ─────────────────────────────────────
  const handleThemeResolved = useCallback(() => {
    setShowThemeConsent(false);
    setThemeSuggestionId(null);
    // Close the modal after theme decision
    onCancel();
  }, [onCancel]);
  // Auto-scroll to focusSeason on mount (quick-edit shortcut)
  useEffect(() => {
    if (!focusSeason || !scrollBodyRef.current) return;
    const el = scrollBodyRef.current.querySelector(`[data-season="${focusSeason}"]`);
    if (el) {
      setTimeout(() => {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        // Briefly highlight the season row
        const row = el as HTMLElement;
        const orig = row.style.outline;
        row.style.outline = `2px solid var(--color-season-${focusSeason})`;
        row.style.outlineOffset = "2px";
        setTimeout(() => {
          row.style.outline = orig;
          row.style.outlineOffset = "";
        }, 1800);
      }, 220);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isDirty =
    selectedLocation !== null ||
    name !== (existingProfile?.name ?? "") ||
    JSON.stringify(selectedSeasons) !== JSON.stringify(existingProfile?.selectedSeasons ?? []) ||
    shadeRisk !== (existingProfile?.shadeRisk ?? "medium") ||
    autonomyDays !== (existingProfile?.autonomyDays ?? 2) ||
    tilt !== (existingProfile?.tilt ?? 0) ||
    roofDirection !== (existingProfile?.roofDirection ?? 0);

  const hasRealSolarData = solarProfile !== null && Object.keys(seasonPsh).length > 0;

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-[100]" style={{ background: "color-mix(in srgb, #000 45%, transparent)", backdropFilter: "blur(4px)" }} onClick={onCancel}>
      {/* Side drawer on desktop, bottom sheet on mobile */}
      <div
        className={`fixed z-[101] flex flex-col overflow-hidden transition-transform duration-300 ease-out ${
          isMobile
            ? "bottom-0 left-0 right-0 max-h-[85vh] rounded-t-2xl"
            : "top-0 right-0 h-full w-full max-w-lg"
        }`}
        style={{ background: P.bg, boxShadow: "0 24px 64px rgba(0,0,0,0.2)" }}
      >
        {isMobile && (
          <div className="flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing flex-shrink-0">
            <div className="w-10 h-1 rounded-full" style={{ background: "var(--color-surface-border)" }} />
          </div>
        )}
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b flex-shrink-0" style={{ borderColor: P.border }}>
          <div>
            <p className="text-sm font-extrabold" style={{ color: P.ink }}>
              {isEditing ? "Edit Location" : "Add Location"}
            </p>
            <p className="text-[10px]" style={{ color: P.inkFaint }}>
              {isEditing
                ? "Update location and solar settings"
                : "Search your location to calibrate solar estimates"}
            </p>
          </div>
          <button
            onClick={onCancel}
            className="w-8 h-8 flex items-center justify-center rounded-lg border cursor-pointer"
            style={{ borderColor: P.border, color: P.inkMuted, background: P.surface }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* Scrollable body */}
        <div ref={scrollBodyRef} className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* ── 1. LOCATION PICKER ── */}
          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase tracking-widest" style={{ color: P.inkFaint }}>
              Location
            </label>
            <UnifiedLocationPicker
              mode="overlay"
              value={selectedLocation}
              onSelect={(result) => setSelectedLocation(result)}
              onClear={() => { setSelectedLocation(null); setSolarProfile(null); setSeasonPsh({}); }}
              countryCode={detection.detectedRegionCountry ?? undefined}
              placeholder="Search city, suburb, national park..."
              accentColor={system.color}
              showGPS={true}
              autoFocus={!isEditing}
            />
            {selectedLocation && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: P.aSoft, border: `1px solid color-mix(in srgb, var(--color-primary) 20%, transparent)` }}>
                <i className="ri-map-pin-fill text-xs" style={{ color: P.a }} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold truncate" style={{ color: P.ink }}>{selectedLocation.name}</p>
                  <p className="text-[9px]" style={{ color: P.inkFaint }}>
                    {selectedLocation.lat.toFixed(4)}°, {selectedLocation.lon.toFixed(4)}°
                    {solarProfile && <span className="ml-1">· {solarProfile.annualAvgPsh}h annual avg PSH</span>}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* ── 2. AI SMART DEFAULTS CHIP ── */}
          {smartDefaultsLoading && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{ background: P.surface, border: `1px solid ${P.border}` }}>
              <i className="ri-loader-4-line animate-spin text-xs" style={{ color: P.learn }} />
              <p className="text-xs font-medium" style={{ color: P.inkMuted }}>Watt is analysing this location...</p>
            </div>
          )}
          {smartDefaults && !smartDefaultsLoading && (
            <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl" style={{ background: P.okBg, border: `1px solid color-mix(in srgb, var(--color-success) 20%, transparent)` }}>
              <i className="ri-sparkling-line text-xs mt-0.5 flex-shrink-0" style={{ color: P.ok }} />
              <div>
                <p className="text-xs font-bold" style={{ color: P.ok }}>Smart defaults applied</p>
                <p className="text-[10px] leading-relaxed" style={{ color: P.inkMuted }}>
                  {smartDefaults.explanation}
                </p>
              </div>
            </div>
          )}

          {/* ── 3. NAME ── */}
          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase tracking-widest" style={{ color: P.inkFaint }}>
              Profile Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Home Base, Summer Trip, Queensland Winter"
              className="w-full rounded-xl px-4 py-3 text-sm font-medium border transition-all focus:outline-none"
              style={{ background: P.surface, borderColor: P.border, color: P.ink }}
            />
            {nameSuggestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {nameSuggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => setName(s)}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer transition-all whitespace-nowrap"
                    style={{
                      background: name === s ? P.aSoft : P.surface,
                      color: name === s ? P.a : P.inkMuted,
                      border: `1px solid ${name === s ? "color-mix(in srgb, var(--color-primary) 30%, transparent)" : P.border}`,
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ── 4+5. SEASONS & USAGE PATTERN (unified) ── */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-black uppercase tracking-widest" style={{ color: P.inkFaint }}>
                Seasons &amp; Usage Pattern
              </label>
              <p className="text-[10px]" style={{ color: P.inkFaint }}>Toggle to select your travel seasons</p>
            </div>
            <p className="text-[10px]" style={{ color: P.inkMuted }}>
              Select which seasons you travel, then set how many cloudy days your build must survive.
            </p>
            <div className="space-y-2">
              {SEASONS.map((season) => {
                const isSelected = selectedSeasons.includes(season.key);
                const pattern = seasonalPatterns[season.key] ?? "week";
                const customDays = seasonalCustomDays[season.key] ?? 2;
                const derivedDays = pattern === "custom"
                  ? customDays
                  : (USAGE_PATTERNS.find((u) => u.key === pattern)?.days ?? 2);
                return (
                  <div
                    key={season.key}
                    data-season={season.key}
                    className="rounded-xl border overflow-hidden transition-all"
                    style={{
                      borderColor: isSelected ? season.borderColor : P.border,
                      borderTopColor: isSelected ? season.color : P.border,
                      borderTopWidth: "2px",
                      opacity: isSelected ? 1 : 0.55,
                    }}
                  >
                    {/* Season header row — click anywhere to toggle */}
                    <button
                      type="button"
                      onClick={() => toggleSeason(season.key)}
                      className="w-full flex items-center justify-between px-3 py-2.5 cursor-pointer transition-all text-left"
                      style={{ background: isSelected ? season.bgColor : P.surface }}
                    >
                      <div className="flex items-center gap-2">
                        {/* Toggle circle */}
                        <div
                          className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 transition-all"
                          style={{
                            background: isSelected ? season.color : "var(--color-surface-muted)",
                            border: `2px solid ${isSelected ? season.color : "var(--color-ink-faint)"}`,
                          }}
                        >
                          {isSelected && <i className="ri-check-line text-white" style={{ fontSize: "9px" }} />}
                        </div>
                        <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0"
                          style={{ background: isSelected ? `color-mix(in srgb, ${season.color} 15%, transparent)` : P.surface }}>
                          <i className={`${season.icon} text-[10px]`} style={{ color: isSelected ? season.color : P.inkFaint }} />
                        </div>
                        <p className="text-[11px] font-bold" style={{ color: isSelected ? season.color : P.inkMuted }}>
                          {season.label}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {hasRealSolarData && seasonPsh[season.key] != null && (
                          <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full"
                            style={{
                              background: isSelected ? `color-mix(in srgb, ${season.color} 15%, transparent)` : P.surface,
                              color: isSelected ? season.color : P.inkFaint,
                            }}>
                            {seasonPsh[season.key].toFixed(1)}h PSH
                          </span>
                        )}
                        {isSelected && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                            style={{ background: `color-mix(in srgb, ${season.color} 12%, transparent)`, color: season.color }}>
                            {derivedDays}d reserve
                          </span>
                        )}
                      </div>
                    </button>

                    {/* Pattern pills — greyed & non-interactive when unselected */}
                    <div
                      className="px-3 py-2.5 space-y-2"
                      style={{
                        background: P.bg,
                        pointerEvents: isSelected ? "auto" : "none",
                      }}
                    >
                      <div className="flex gap-1.5 flex-wrap">
                        {USAGE_PATTERNS.map((p) => {
                          const isAct = pattern === p.key;
                          return (
                            <button
                              key={p.key}
                              onClick={() => handleSeasonPattern(season.key, p.key)}
                              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap"
                              style={{
                                background: isAct && isSelected ? season.bgColor : P.surface,
                                borderColor: isAct && isSelected ? season.borderColor : P.border,
                                color: isAct && isSelected ? season.color : P.inkFaint,
                                opacity: isSelected ? 1 : 0.5,
                              }}
                            >
                              <i className={`${p.icon} text-[9px]`} />
                              <span>{p.label}</span>
                              {!p.isCustom && (
                                <span className="opacity-60 text-[9px]">{p.days}d</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {/* Custom stepper — only when Custom is selected on an active season */}
                      {pattern === "custom" && isSelected && (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => setSeasonalCustomDays((prev) => ({ ...prev, [season.key]: Math.max(1, (prev[season.key] ?? 2) - 1) }))}
                            className="w-7 h-7 flex items-center justify-center rounded-lg border cursor-pointer transition-all"
                            style={{ borderColor: season.borderColor, color: season.color, background: season.bgColor }}>
                            <i className="ri-subtract-line text-[10px]" />
                          </button>
                          <div className="flex-1 flex items-center justify-center">
                            <span className="text-sm font-bold" style={{ color: season.color }}>
                              {customDays} {customDays === 1 ? "day" : "days"}
                            </span>
                          </div>
                          <button
                            onClick={() => setSeasonalCustomDays((prev) => ({ ...prev, [season.key]: Math.min(14, (prev[season.key] ?? 2) + 1) }))}
                            className="w-7 h-7 flex items-center justify-center rounded-lg border cursor-pointer transition-all"
                            style={{ borderColor: season.borderColor, color: season.color, background: season.bgColor }}>
                            <i className="ri-add-line text-[10px]" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              {/* Summary across selected seasons */}
              {selectedSeasons.length > 1 && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl"
                  style={{ background: P.aSoft, border: `1px solid color-mix(in srgb, var(--color-primary) 20%, transparent)` }}>
                  <i className="ri-battery-charge-line text-xs flex-shrink-0" style={{ color: P.a }} />
                  <p className="text-[10px] font-semibold flex-1 min-w-0" style={{ color: P.a }}>
                    {SEASONS.filter((s) => selectedSeasons.includes(s.key)).map((s) => {
                      const p = seasonalPatterns[s.key] ?? "week";
                      const d = p === "custom" ? (seasonalCustomDays[s.key] ?? 2) : (USAGE_PATTERNS.find((u) => u.key === p)?.days ?? 2);
                      return `${s.label}: ${d}d`;
                    }).join(" · ")}
                  </p>
                </div>
              )}
              {selectedSeasons.length === 0 && (
                <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl border"
                  style={{ borderColor: P.warn, background: P.warnBg }}>
                  <i className="ri-alert-line text-xs" style={{ color: P.warn }} />
                  <p className="text-[10px] font-semibold" style={{ color: P.warn }}>Select at least one season to save.</p>
                </div>
              )}
            </div>
          </div>

          {/* ── 7. SHADE RISK ── */}
          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase tracking-widest" style={{ color: P.inkFaint }}>
              Shade Risk
            </label>
            <div className="grid grid-cols-3 gap-2">
              {SHADE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setShadeRisk(opt.value)}
                  className="flex flex-col items-center gap-1.5 px-3 py-2.5 rounded-xl border transition-all cursor-pointer"
                  style={{
                    background: shadeRisk === opt.value ? P.warnBg : P.surface,
                    borderColor: shadeRisk === opt.value ? "color-mix(in srgb, var(--color-warning) 30%, transparent)" : P.border,
                  }}
                >
                  <i className={`${opt.icon} text-sm`} style={{ color: shadeRisk === opt.value ? P.warn : P.inkFaint }} />
                  <span className="text-[11px] font-bold" style={{ color: shadeRisk === opt.value ? P.warn : P.inkMuted }}>
                    {opt.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── "Make this my active location" toggle — create flow only ── */}
        {!isEditing && (
          <div
            className="mx-5 mb-1 flex items-center justify-between py-3 px-4 rounded-xl border"
            style={{
              borderColor: makeActive
                ? `color-mix(in srgb, var(--color-build) 30%, transparent)`
                : P.border,
              background: makeActive
                ? `color-mix(in srgb, var(--color-build) 5%, transparent)`
                : P.surface,
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                style={{
                  background: makeActive
                    ? `color-mix(in srgb, var(--color-build) 14%, transparent)`
                    : "var(--color-surface-muted)",
                }}
              >
                <i
                  className="ri-map-pin-time-line text-xs"
                  style={{ color: makeActive ? "var(--color-build)" : "var(--color-ink-faint)" }}
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold" style={{ color: makeActive ? "var(--color-build)" : "var(--color-ink)" }}>
                  Make this my active location
                </p>
                <p className="text-[9px]" style={{ color: P.inkFaint }}>
                  Drives solar estimates and autonomy numbers
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMakeActive((v) => !v)}
              className="relative flex-shrink-0 w-11 h-6 rounded-full cursor-pointer transition-all"
              style={{ background: makeActive ? "var(--color-build)" : "var(--color-surface-border)" }}
              role="switch"
              aria-checked={makeActive}
            >
              <span
                className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all duration-200"
                style={{ left: makeActive ? "calc(100% - 1.375rem)" : "0.125rem" }}
              />
            </button>
          </div>
        )}

        {/* Theme consent banner — shown after successful save when makeActive was ON */}
        {showThemeConsent && themeSuggestionId && (
          <div className="mx-5 mb-3 mt-2">
            <RegionalThemeConsentBanner
              suggestedPaletteId={themeSuggestionId}
              regionLabel={themeRegionLabel}
              onSwitch={handleThemeResolved}
              onKeep={handleThemeResolved}
            />
          </div>
        )}

        {/* Sticky footer */}
        <div className="px-5 py-4 border-t flex-shrink-0" style={{ borderColor: P.border, background: P.bg }}>
          {!showThemeConsent && (
            <div className="flex items-center gap-3">
              {isDirty && !isEditing && (
                <span className="text-[10px] font-semibold" style={{ color: P.inkFaint }}>
                  <i className="ri-edit-circle-line mr-1" />
                  Unsaved changes
                </span>
              )}
              <div className="flex-1" />
              <button
                onClick={onCancel}
                className="px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer transition-all whitespace-nowrap"
                style={{ borderColor: P.border, color: P.inkMuted, background: P.surface }}
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!canSave || saving}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer transition-all whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: P.a }}
              >
                {saving ? (
                  <>
                    <i className="ri-loader-4-line animate-spin text-xs" />
                    Saving...
                  </>
                ) : (
                  <>
                    <i className="ri-save-line text-xs" />
                    {isEditing ? "Save Changes" : makeActive ? "Add & Set Active" : "Add Location"}
                  </>
                )}
              </button>
            </div>
          )}
          {showThemeConsent && (
            <p className="text-[10px] text-center" style={{ color: P.inkFaint }}>
              Location saved — resolve the theme above to finish
            </p>
          )}
        </div>
      </div>
    </div>
  );
}