import { useState, useCallback, useEffect } from "react";
import { useWatt } from "@/contexts/WattContext";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import { SYSTEM_TYPE_META, getDisplayName, upsertSystemAsync, generateId, upsertLocationProfileAsync } from "@/lib/systemData";
import { supabase } from "@/lib/supabase";
import UnifiedLocationPicker from "@/components/feature/UnifiedLocationPicker";
import type { LocationResult } from "@/components/feature/UnifiedLocationPicker";
import Portal from "@/components/base/Portal";
import RegionalThemeConsentBanner, { getSuggestedPaletteForLocation, shouldPromptThemeChange } from "@/components/feature/RegionalThemeConsentBanner";
import { loadSavedPaletteId, resolvePaletteById } from "@/lib/palette";

type SeasonKey = "summer" | "autumn" | "winter" | "spring";

function getSeasonDesc(key: SeasonKey, country?: string | null, locationName?: string | null): string {
  const loc = (locationName ?? "").toLowerCase();
  const cnt = (country ?? "").toLowerCase();
  const isSouthernHemisphere = cnt === "au" || cnt === "australia" || cnt === "nz" || cnt === "new zealand" || cnt === "za" || cnt === "south africa" || (!!loc && (loc.includes("tasmania") || loc.includes("victoria") || loc.includes("queensland") || loc.includes("nsw") || loc.includes("south australia") || loc.includes("western australia")));
  const isTasmania = loc.includes("tasmania") || loc.includes("hobart") || loc.includes("launceston");
  const isQld = loc.includes("queensland") || loc.includes("qld") || loc.includes("cairns") || loc.includes("gold coast");
  const isNorthernTerritory = loc.includes("northern territory") || loc.includes("darwin") || loc.includes("kakadu");
  const isUK = cnt === "gb" || cnt === "uk" || cnt === "united kingdom";
  const isCanada = cnt === "ca" || cnt === "canada";
  const isUS = cnt === "us" || cnt === "usa" || cnt === "united states";

  if (isSouthernHemisphere) {
    if (isTasmania) {
      const d: Record<SeasonKey, string> = { summer: "Mild summers, ideal for coastal and highland camping", autumn: "Moody skies, forest colours, great hiking weather", winter: "Cold, wet, and unpredictable — heater is a must", spring: "Wildflowers, variable weather, uncrowded parks" };
      return d[key] ?? "";
    }
    if (isQld) {
      const d: Record<SeasonKey, string> = { summer: "Hot and humid, wet season up north — watch for storms", autumn: "Cooling down, excellent dry conditions inland", winter: "Peak camping season — warm days, cool nights", spring: "Heating up fast, start of wildflower season" };
      return d[key] ?? "";
    }
    if (isNorthernTerritory) {
      const d: Record<SeasonKey, string> = { summer: "Wet season — roads may close, stunning lightning storms", autumn: "Dry season beginning — cooler and more accessible", winter: "Peak dry season — perfect conditions for remote travel", spring: "Heating fast, dry season winding down" };
      return d[key] ?? "";
    }
    const d: Record<SeasonKey, string> = { summer: "Peak camping season, beach and outback trips", autumn: "Shoulder season — mild temperatures, less crowded", winter: "Cold weather trips, heater required at altitude", spring: "Wildflowers and moderate weather, good solar" };
    return d[key] ?? "";
  }
  if (isUK) {
    const d: Record<SeasonKey, string> = { summer: "Best weather window — festivals, highlands, coasts", autumn: "Shorter days, leaf colour, good for off-grid retreats", winter: "Very low solar, high heating loads, short trips only", spring: "Improving weather, variable — good test for your system" };
    return d[key] ?? "";
  }
  if (isCanada) {
    const d: Record<SeasonKey, string> = { summer: "Peak season — long days, best solar window", autumn: "Stunning foliage, cooling fast, good shoulder trips", winter: "Extreme cold, very low solar, high battery demand", spring: "Mud season — warming up, solar improving" };
    return d[key] ?? "";
  }
  if (isUS) {
    const d: Record<SeasonKey, string> = { summer: "Peak camping season, high AC demand in desert/south", autumn: "Excellent conditions across most regions", winter: "Cold in north, mild in south — solar varies a lot", spring: "Great conditions, build season for new rigs" };
    return d[key] ?? "";
  }
  const d: Record<SeasonKey, string> = { summer: "Best solar window, peak camping and travel season", autumn: "Shoulder season, mild temperatures, good conditions", winter: "Low solar output, cold weather, heater required", spring: "Solar improving, wildflowers, moderate weather" };
  return d[key] ?? "";
}

const SEASON_BASE: Array<{ key: SeasonKey; label: string; icon: string; color: string }> = [
  { key: "summer", label: "Summer", icon: "ri-sun-line", color: "#c8860a" },
  { key: "autumn", label: "Autumn", icon: "ri-leaf-line", color: "#a0522d" },
  { key: "winter", label: "Winter", icon: "ri-snowflake-line", color: "#5a7a96" },
  { key: "spring", label: "Spring", icon: "ri-flower-line", color: "#6b8e5a" },
];

const AUTONOMY_OPTIONS = [
  { key: "weekend", days: 1, label: "Weekend", icon: "ri-car-line", desc: "1–2 days" },
  { key: "week", days: 2, label: "Week", icon: "ri-road-map-line", desc: "3–7 days" },
  { key: "fulltime", days: 3, label: "Full-time", icon: "ri-home-heart-line", desc: "7+ days" },
];

const REGULATION_STANDARDS: Record<string, string> = {
  gb: "BS 7671", uk: "BS 7671", "united kingdom": "BS 7671",
  de: "EN 1648", fr: "EN 1648", it: "EN 1648", es: "EN 1648",
  nl: "EN 1648", be: "EN 1648", ch: "EN 1648", at: "EN 1648",
  pl: "EN 1648", cz: "EN 1648", pt: "EN 1648", gr: "EN 1648",
  no: "EN 1648", se: "EN 1648", fi: "EN 1648", dk: "EN 1648",
  ie: "EN 1648",
  au: "AS/NZS 3000", australia: "AS/NZS 3000",
  nz: "AS/NZS 3000", "new zealand": "AS/NZS 3000",
  us: "NEC 551/552", usa: "NEC 551/552", "united states": "NEC 551/552",
  ca: "CSA C22.1", canada: "CSA C22.1",
  za: "SANS 10142", "south africa": "SANS 10142",
};

const SHORE_POWER_DEFAULTS: Record<string, { voltage: number; amps: number; inlet: string }> = {
  gb: { voltage: 230, amps: 16, inlet: "BS 1363" },
  uk: { voltage: 230, amps: 16, inlet: "BS 1363" },
  de: { voltage: 230, amps: 16, inlet: "CEE 7/7" },
  fr: { voltage: 230, amps: 16, inlet: "CEE 7/7" },
  it: { voltage: 230, amps: 16, inlet: "CEE 7/7" },
  es: { voltage: 230, amps: 16, inlet: "CEE 7/7" },
  nl: { voltage: 230, amps: 16, inlet: "CEE 7/7" },
  be: { voltage: 230, amps: 16, inlet: "CEE 7/7" },
  au: { voltage: 230, amps: 10, inlet: "AS/NZS 3112" },
  nz: { voltage: 230, amps: 10, inlet: "AS/NZS 3112" },
  us: { voltage: 120, amps: 15, inlet: "NEMA 5-15" },
  za: { voltage: 230, amps: 16, inlet: "SANS 164" },
  ca: { voltage: 120, amps: 15, inlet: "NEMA 5-15" },
};

function getRegulation(country: string | null): string | null {
  if (!country) return null;
  return REGULATION_STANDARDS[country.toLowerCase()] ?? null;
}

function getShorePowerDefault(country: string | null): { voltage: number; amps: number; inlet: string } | null {
  if (!country) return null;
  return SHORE_POWER_DEFAULTS[country.toLowerCase()] ?? null;
}

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  locationProfiles: LocationProfile[];
  onSave: () => void;
  onClose: () => void;
}

type Step = "choose" | "location" | "autonomy" | "seasons" | "solar_context" | "home_base" | "theme" | "summary";

const STEPS: Step[] = ["choose", "location", "autonomy", "seasons", "solar_context", "home_base", "theme", "summary"];
const STEP_LABELS: Record<Step, string> = {
  choose: "Action",
  location: "Home base",
  autonomy: "Autonomy",
  seasons: "Seasons",
  solar_context: "Shade Risk",
  home_base: "Status",
  theme: "Colours",
  summary: "All set",
};

// Moving rig types (van, rv, truck, marine, skoolie, rooftop_tent) skip the solar context
// step entirely since their panels move with them — location shade doesn't apply the same way.
// Non-moving rigs (cabin, camper_trailer, caravan) DO benefit from shade risk.
const MOVING_RIG_TYPES = new Set(["van", "rv", "truck", "marine", "skoolie", "rooftop_tent"]);

export default function LocationCopilotModal({ system, locationProfile, locationProfiles, onSave, onClose }: Props) {
  const { openWatt } = useWatt();
  const { user } = useAuth();
  const { showToast } = useToast();
  const meta = SYSTEM_TYPE_META[system.type];
  const displayName = getDisplayName(system);

  const initialSeasons = (() => {
    const lp = locationProfile?.selectedSeasons as SeasonKey[] | undefined;
    if (lp && lp.length > 0) return lp;
    const raw = (system as Record<string, unknown>).selected_seasons as SeasonKey[] | undefined;
    if (raw && raw.length > 0) return raw;
    return [] as SeasonKey[];
  })();

  const resolvedCountry = locationProfile?.country ?? null;
  const resolvedLocationName = locationProfile?.locationName ?? null;

  const [step, setStep] = useState<Step>("choose");
  const [mode, setMode] = useState<"add" | "edit" | null>(null);
  const [editingProfile, setEditingProfile] = useState<LocationProfile | null>(locationProfile);

  const [locationResult, setLocationResult] = useState<LocationResult | null>(
    locationProfile?.lat && locationProfile?.lon
      ? { name: locationProfile.locationName ?? "", lat: locationProfile.lat, lon: locationProfile.lon, country: locationProfile.country ?? undefined }
      : null
  );
  const [friendlyName, setFriendlyName] = useState(locationProfile?.name ?? "");
  const [selectedSeasons, setSelectedSeasons] = useState<SeasonKey[]>(
    initialSeasons.length > 0 ? initialSeasons : (["summer", "autumn", "winter", "spring"] as SeasonKey[])
  );
  const [seasonAutonomy, setSeasonAutonomy] = useState<Record<SeasonKey, "weekend" | "week" | "fulltime">>({
    summer: "weekend", autumn: "weekend", winter: "weekend", spring: "weekend",
  });
  const [makeHomeBase, setMakeHomeBase] = useState(true);
  const [makeActive, setMakeActive] = useState(true);
  const [switchTheme, setSwitchTheme] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedSuccessfully, setSavedSuccessfully] = useState(false);

  // Solar context state — pre-filled from existing arrays if available
  const getDefaultSolarContext = useCallback(() => {
    const ai = (system as Record<string, unknown>).atomicInventory as Record<string, unknown> | null | undefined;
    const arrays = (ai?.solarArrays as Array<Record<string, unknown>> | undefined) ?? [];
    const firstArray = arrays[0];
    return {
      mountType: (firstArray?.mountType as string) || locationProfile?.selectedMount || "flat",
      tiltAngle: (firstArray?.tiltAngle as number) ?? locationProfile?.tilt ?? 15,
      azimuth: (firstArray?.azimuth as number) ?? locationProfile?.roofDirection ?? 0,
      shadeRisk: (firstArray?.shadeLevel as string) || locationProfile?.shadeRisk || "moderate",
      soilingLevel: (firstArray?.soilingLevel as string) || (locationProfile as Record<string, unknown>)?.soilingLevel as string || "moderate",
    };
  }, [system, locationProfile]);

  const [mountType, setMountType] = useState<string>(getDefaultSolarContext().mountType);
  const [tiltAngle, setTiltAngle] = useState<number>(getDefaultSolarContext().tiltAngle);
  const [azimuth, setAzimuth] = useState<number>(getDefaultSolarContext().azimuth);
  const [shadeRisk, setShadeRisk] = useState<string>(getDefaultSolarContext().shadeRisk);
  const [soilingLevel, setSoilingLevel] = useState<string>(getDefaultSolarContext().soilingLevel);

  // Theme consent state
  const [showThemeConsent, setShowThemeConsent] = useState(false);
  const [themePaletteId, setThemePaletteId] = useState<string | null>(null);
  const [themeRegionLabel, setThemeRegionLabel] = useState<string>("");

  // Moving rigs skip the shade risk step — their panels travel with them
  const isMovingRig = MOVING_RIG_TYPES.has(system.type);
  const visibleSteps: Step[] = isMovingRig
    ? ["location", "seasons", "autonomy", "home_base", "theme", "summary"]
    : ["location", "seasons", "autonomy", "solar_context", "home_base", "theme", "summary"];
  const stepIdx = STEPS.indexOf(step);
  const isFirst = step === "choose";
  const isLast = step === "summary";

  const toggleSeason = useCallback((s: SeasonKey) => {
    setSelectedSeasons((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  }, []);

  const handleChooseAction = useCallback((action: "add" | "edit", profile?: LocationProfile) => {
    setMode(action);
    if (action === "edit" && profile) {
      setEditingProfile(profile);
      setLocationResult({ name: profile.locationName ?? "", lat: profile.lat ?? 0, lon: profile.lon ?? 0, country: profile.country ?? undefined });
      setFriendlyName(profile.name ?? "");
      setSelectedSeasons((profile.selectedSeasons as SeasonKey[] | undefined) ?? initialSeasons);
      setMakeHomeBase(profile.isHome ?? false);
      setMakeActive(profile.id === system.activeLocationProfileId);
    } else {
      setEditingProfile(null);
      setLocationResult(null);
      setFriendlyName("");
      setSelectedSeasons(["summer", "autumn", "winter", "spring"] as SeasonKey[]);
      setSeasonAutonomy({ summer: "weekend", autumn: "weekend", winter: "weekend", spring: "weekend" });
      setMakeHomeBase(locationProfiles.filter(p => p.systemId === system.id).length === 0);
      setMakeActive(true);
    }
    setShowThemeConsent(false);
    setThemePaletteId(null);
    setThemeRegionLabel("");
    setSwitchTheme(false);
    setSavedSuccessfully(false);
    // Reset solar context from defaults
    const sc = (() => {
      const ai2 = (system as Record<string, unknown>).atomicInventory as Record<string, unknown> | null | undefined;
      const arrs = (ai2?.solarArrays as Array<Record<string, unknown>> | undefined) ?? [];
      const first = arrs[0];
      return {
        mountType: (first?.mountType as string) || locationProfile?.selectedMount || "flat",
        tiltAngle: (first?.tiltAngle as number) ?? locationProfile?.tilt ?? 15,
        azimuth: (first?.azimuth as number) ?? locationProfile?.roofDirection ?? 0,
        shadeRisk: (first?.shadeLevel as string) || locationProfile?.shadeRisk || "moderate",
        soilingLevel: (first?.soilingLevel as string) || (locationProfile as Record<string, unknown>)?.soilingLevel as string || "moderate",
      };
    })();
    setMountType(sc.mountType);
    setTiltAngle(sc.tiltAngle);
    setAzimuth(sc.azimuth);
    setShadeRisk(sc.shadeRisk);
    setSoilingLevel(sc.soilingLevel);
    setStep("location");
  }, [initialSeasons, system.activeLocationProfileId, system.id, locationProfiles]);

  const handleNext = useCallback(() => {
    const visIdx = visibleSteps.indexOf(step as Step);
    if (step === "choose") {
      setStep("location");
    } else if (visIdx >= 0 && visIdx < visibleSteps.length - 1) {
      setStep(visibleSteps[visIdx + 1]);
    }
  }, [step, visibleSteps]);

  const handleBack = useCallback(() => {
    const visIdx = visibleSteps.indexOf(step as Step);
    if (visIdx > 0) {
      setStep(visibleSteps[visIdx - 1]);
    } else {
      setStep("choose");
    }
  }, [step, visibleSteps]);

  const canProceedLocation = !!locationResult;
  const canProceedSeasons = selectedSeasons.length > 0;
  const currentCountry = locationResult?.country ?? resolvedCountry;
  const currentLocationName = locationResult?.name ?? resolvedLocationName;
  const currentRegulation = getRegulation(currentCountry);
  const currentShorePower = getShorePowerDefault(currentCountry);

  // Compute theme suggestion for the new location — MUST be above handleSave (TDZ)
  const themeSuggestion = (() => {
    if (!currentCountry) return null;
    return getSuggestedPaletteForLocation(currentCountry, currentLocationName);
  })();
  const shouldShowThemeStep = makeActive && themeSuggestion && shouldPromptThemeChange(themeSuggestion.paletteId);

  const handleSave = useCallback(async () => {
    if (!user) {
      showToast("Sign in to save location", "error");
      return;
    }
    setSaving(true);
    try {
      const autonomyDays = (() => {
        const daysMap: Record<string, number> = { weekend: 1, week: 2, fulltime: 3 };
        const vals = selectedSeasons.map((s) => daysMap[seasonAutonomy[s] ?? "week"] ?? 7);
        return Math.max(...vals, 2);
      })();

      if (locationResult) {
        const now = new Date().toISOString();
        const nameToUse = friendlyName.trim() || locationResult.name;

        let updatedProfile: LocationProfile;

        // Build per-season autonomy map (days numbers: weekend=1, week=2, fulltime=3)
        const seasonalAutonomy: Record<string, number> = {};
        const seasonDurations: Record<string, string> = {};
        const daysMap: Record<string, number> = { weekend: 1, week: 2, fulltime: 3 };
        for (const s of selectedSeasons) {
          seasonalAutonomy[s] = daysMap[seasonAutonomy[s] ?? "week"] ?? 2;
          seasonDurations[s] = seasonAutonomy[s] ?? "weekend";
        }

        if (mode === "edit" && editingProfile) {
          updatedProfile = {
            ...editingProfile,
            name: nameToUse,
            lat: locationResult.lat,
            lon: locationResult.lon,
            locationName: locationResult.name,
            country: locationResult.country ?? editingProfile.country,
            selectedSeasons,
            seasonalAutonomy,
            seasonDurations,
            autonomyDays,
            isHome: makeHomeBase,
            shadeRisk,
            // store applied theme so wizard re-opens with correct "current theme" next time
            ...(makeActive && switchTheme && themeSuggestion ? { themePaletteId: themeSuggestion.paletteId } : {}),
            updatedAt: now,
          } as LocationProfile;
        } else {
          updatedProfile = {
            id: generateId("loc"),
            systemId: system.id,
            name: nameToUse,
            locationName: locationResult.name,
            lat: locationResult.lat,
            lon: locationResult.lon,
            country: locationResult.country ?? null,
            selectedSeasons,
            seasonalAutonomy,
            seasonDurations,
            avgSunHours: null,
            tilt: 15,
            roofDirection: 180,
            shadeRisk,
            selectedMount: "flat",
            selectedCharging: [],
            installationZones: [],
            autonomyDays,
            isHome: makeHomeBase,
            ...(makeActive && switchTheme && themeSuggestion ? { themePaletteId: themeSuggestion.paletteId } : {}),
            createdAt: now,
            updatedAt: now,
          } as LocationProfile;
        }

        if (makeHomeBase) {
          for (const p of locationProfiles.filter(lp => lp.systemId === system.id && lp.id !== updatedProfile.id)) {
            await upsertLocationProfileAsync({ ...p, isHome: false });
          }
        }

        await upsertLocationProfileAsync(updatedProfile);

        const updatedSystem: typeof system = {
          ...system,
          activeLocationProfileId: makeActive ? updatedProfile.id : system.activeLocationProfileId,
          selected_seasons: selectedSeasons,
          autonomyDays,
          updatedAt: now,
        } as typeof system;
        await upsertSystemAsync(updatedSystem);

        // Apply theme switch if user chose to
        if (makeActive && switchTheme && themeSuggestion) {
          const { savePalette, applyPalette, resolvePaletteById } = await import("@/lib/palette");
          const palette = resolvePaletteById(themeSuggestion.paletteId);
          if (palette) {
            // Cinematic transition
            const wiper = document.createElement("div");
            wiper.style.cssText = [
              "position: fixed", "inset: 0", "z-index: 9999", "pointer-events: none",
              `background: linear-gradient(90deg, ${palette.c1} 0%, ${palette.c2} 40%, ${palette.c3} 70%, ${palette.c5} 100%)`,
              "opacity: 0", "transition: opacity 0.35s ease",
            ].join("; ");
            document.body.appendChild(wiper);
            requestAnimationFrame(() => {
              wiper.style.opacity = "0.8";
              setTimeout(() => {
                savePalette(themeSuggestion.paletteId);
                applyPalette(palette);
                window.dispatchEvent(new StorageEvent("storage", {
                  key: "offgrid-palette",
                  newValue: themeSuggestion.paletteId,
                  storageArea: localStorage,
                }));
                import("@/lib/themeLocale").then(({ saveLocaleOverride }) => {
                  saveLocaleOverride({
                    paletteId: themeSuggestion.paletteId,
                    themeId: themeSuggestion.paletteId,
                    regionLabel: themeSuggestion.regionLabel,
                    regionCode: themeSuggestion.regionLabel,
                  });
                });
                wiper.style.transition = "opacity 0.55s ease";
                wiper.style.opacity = "0";
                setTimeout(() => document.body.contains(wiper) && document.body.removeChild(wiper), 650);
              }, 400);
            });
          }
        } else if (makeActive) {
          // Check for theme change — if country changed but user didn't see theme step
          const oldActiveProfile = locationProfiles.find(p => p.id === system.activeLocationProfileId);
          const oldCountry = oldActiveProfile?.country ?? null;
          const newCountry = updatedProfile.country ?? null;
          if (newCountry && oldCountry?.toLowerCase() !== newCountry.toLowerCase() && !switchTheme) {
            const suggestion = getSuggestedPaletteForLocation(newCountry, updatedProfile.locationName);
            if (suggestion && shouldPromptThemeChange(suggestion.paletteId)) {
              setThemePaletteId(suggestion.paletteId);
              setThemeRegionLabel(suggestion.regionLabel);
              setShowThemeConsent(true);
            }
          }
        }
      }

      if (selectedSeasons.length > 0) {
        for (const s of selectedSeasons) {
          const { data: existing } = await supabase
            .from("seasonal_profiles")
            .select("id")
            .eq("system_id", system.id)
            .eq("season", s)
            .maybeSingle();
          if (!existing?.id) {
            await supabase.from("seasonal_profiles").insert({
              user_id: user.id,
              system_id: system.id,
              season: s,
              label: s,
            });
          }
        }
      }

      setSavedSuccessfully(true);
      onSave();
    } catch (err) {
      showToast("Couldn't save location — try again", "error");
      console.error(err);
    } finally {
      setSaving(false);
    }
  }, [user, system, selectedSeasons, seasonAutonomy, locationResult, locationProfiles, mode, editingProfile, makeHomeBase, makeActive, switchTheme, themeSuggestion, friendlyName, showToast, onSave]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[600] flex items-center justify-center p-4"
        style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(8px)" }}
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        <div
          className="w-full max-w-2xl rounded-2xl overflow-hidden flex flex-col"
          style={{
            background: "var(--color-card)",
            border: "1px solid var(--color-surface-border)",
            maxHeight: "94vh",
            minHeight: "560px",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-5 py-4 border-b flex-shrink-0"
            style={{
              borderColor: "var(--color-surface-border)",
              background: "color-mix(in srgb, var(--color-travel) 6%, var(--color-card))",
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: "color-mix(in srgb, var(--color-travel) 14%, var(--color-surface))" }}
              >
                <i className="ri-map-pin-2-line text-base" style={{ color: "var(--color-travel)" }} />
              </div>
              <div>
                <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
                  Location Setup
                </p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{displayName} · powered by ERA5 climate data</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
              style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-subtle)" }}
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>

          {/* Step indicator */}
          {step !== "choose" && (
            <div
              className="flex items-center px-5 py-3 border-b gap-1 flex-shrink-0"
              style={{ borderColor: "var(--color-surface-border)" }}
            >
              {visibleSteps.map((s, idx) => {
                const isActive = s === step;
                const curIdx = visibleSteps.indexOf(step as Step);
                const isDone = curIdx > idx;
                return (
                  <div key={s} className="flex items-center gap-1 flex-1">
                    <div className="flex items-center gap-1.5 flex-1">
                      <div
                        className="w-6 h-6 flex items-center justify-center rounded-full text-[9px] font-black flex-shrink-0"
                        style={{
                          background: isDone ? "var(--color-success)" : isActive ? "var(--color-travel)" : "var(--color-surface-subtle)",
                          color: isDone || isActive ? "#fff" : "var(--color-ink-faint)",
                        }}
                      >
                        {isDone ? <i className="ri-check-line text-[9px]" /> : idx + 1}
                      </div>
                      <p
                        className="text-[9px] font-bold whitespace-nowrap hidden sm:block"
                        style={{ color: isActive ? "var(--color-ink)" : "var(--color-ink-faint)" }}
                      >
                        {STEP_LABELS[s]}
                      </p>
                    </div>
                    {idx < visibleSteps.length - 1 && (
                      <div className="h-px flex-1 mx-1" style={{ background: isDone ? "var(--color-success)" : "var(--color-surface-border)" }} />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5">

            {/* STEP 0: Choose */}
            {step === "choose" && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                    What would you like to do?
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    Add a new location or update an existing one for {displayName}.
                  </p>
                </div>

                <button
                  onClick={() => handleChooseAction("add")}
                  className="w-full flex items-start gap-4 p-4 rounded-xl border text-left cursor-pointer transition-all hover:opacity-90"
                  style={{
                    background: "color-mix(in srgb, var(--color-travel) 5%, var(--color-surface))",
                    borderColor: "color-mix(in srgb, var(--color-travel) 25%, var(--color-border))",
                  }}
                >
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-travel) 15%, var(--color-surface))" }}>
                    <i className="ri-map-pin-add-line text-lg" style={{ color: "var(--color-travel)" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Add a new location</p>
                    <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                      Add a new home base or camping region. Unlocks ERA5 solar data for that area.
                    </p>
                  </div>
                  <i className="ri-arrow-right-s-line text-base flex-shrink-0 self-center" style={{ color: "var(--color-travel)" }} />
                </button>

                {locationProfiles.filter((p) => p.systemId === system.id).length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                      <i className="ri-edit-line mr-1" />Edit existing location
                    </p>
                    {locationProfiles.filter((p) => p.systemId === system.id).map((profile) => (
                      <button
                        key={profile.id}
                        onClick={() => handleChooseAction("edit", profile)}
                        className="w-full flex items-center gap-3 p-3.5 rounded-xl border text-left cursor-pointer transition-all hover:opacity-90"
                        style={{
                          background: "var(--color-surface-subtle)",
                          borderColor: "var(--color-surface-border)",
                        }}
                      >
                        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))" }}>
                          <i className="ri-map-pin-2-fill text-sm" style={{ color: "var(--color-build)" }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
                            {profile.name || profile.locationName || "Unknown location"}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                              {profile.lat && profile.lon
                                ? `${profile.lat.toFixed(2)}°, ${profile.lon.toFixed(2)}°`
                                : "No coordinates"}
                            </p>
                            {profile.isHome && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)" }}>Home base</span>
                            )}
                            {profile.id === system.activeLocationProfileId && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-travel) 12%, transparent)", color: "var(--color-travel)" }}>Active</span>
                            )}
                          </div>
                        </div>
                        <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                      </button>
                    ))}
                  </div>
                ) : (
                  <div
                    className="p-4 rounded-xl border text-center"
                    style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)", borderStyle: "dashed" }}
                  >
                    <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>No existing locations yet — add your first one above</p>
                  </div>
                )}

                <div
                  className="flex items-start gap-2.5 p-3 rounded-xl border"
                  style={{ background: "color-mix(in srgb, var(--color-travel) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-travel) 20%, var(--color-border))" }}
                >
                  <i className="ri-robot-2-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-travel)" }} />
                  <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    <strong style={{ color: "var(--color-ink)" }}>Watt:</strong> With a real location I can pull 20-year ERA5 climate data. This gives you actual monthly sun hours, temperature profiles, and weather variability — 15–30% more accurate than regional averages.
                  </p>
                </div>
              </div>
            )}

            {/* STEP 1: Location */}
            {step === "location" && (
              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                    {mode === "edit" ? `Update ${displayName}'s location` : `Where is ${displayName}'s home base?`}
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    Unlocks real 20-year ERA5 climate data — actual monthly sun hours, temperature, and weather patterns.
                  </p>
                </div>

                {locationResult && (
                  <div
                    className="flex items-center gap-2 p-3 rounded-xl border"
                    style={{ background: "color-mix(in srgb, var(--color-travel) 6%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-travel) 25%, var(--color-border))" }}
                  >
                    <i className="ri-map-pin-2-fill text-xs flex-shrink-0" style={{ color: "var(--color-travel)" }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{locationResult.name}</p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                        {locationResult.lat.toFixed(3)}°, {locationResult.lon.toFixed(3)}°
                        {mode === "edit" ? " · Search to update" : " · Selected"}
                      </p>
                    </div>
                    <i className="ri-check-fill text-sm flex-shrink-0" style={{ color: "var(--color-travel)" }} />
                  </div>
                )}

                <div
                  className="rounded-xl border overflow-hidden"
                  style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-subtle)", minHeight: "240px" }}
                >
                  <div className="p-3">
                    <UnifiedLocationPicker
                      mode="full"
                      value={locationResult}
                      onSelect={(r) => {
                        setLocationResult(r);
                        if (!friendlyName.trim()) setFriendlyName(r.name);
                      }}
                      onClear={() => setLocationResult(null)}
                      placeholder="Search city, suburb, region..."
                      accentColor="var(--color-travel)"
                      showTypeLabels={true}
                      showGPS={true}
                      autoFocus={!locationResult}
                    />
                  </div>
                </div>

                {/* Friendly name input */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-muted)" }}>
                    Friendly name{" "}
                    <span className="font-normal normal-case">
                      {locationResult?.name
                        ? `(e.g. "${locationResult.name.split(",")[0].trim()} Base")`
                        : '(e.g. "Tasmania Base")'}
                    </span>
                  </label>
                  <input
                    type="text"
                    value={friendlyName}
                    onChange={(e) => setFriendlyName(e.target.value)}
                    placeholder={locationResult?.name ? `${locationResult.name.split(",")[0].trim()} Base` : "Name this location..."}
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                    style={{
                      background: "var(--color-surface-muted)",
                      border: "1.5px solid var(--color-border)",
                      color: "var(--color-ink)",
                      fontSize: "14px",
                    }}
                  />
                  <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                    This is how the location appears in your list. The actual location name is used for climate data.
                  </p>
                </div>

                <p className="text-[10px] text-center" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-information-line mr-1" />
                  ERA5 data unlocks after saving — seasonal solar forecasts update automatically.
                </p>
              </div>
            )}

            {/* STEP 2: Seasons */}
            {step === "seasons" && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                    Which seasons will {displayName} be used here?
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    This drives season-specific solar forecasts and battery autonomy calculations for this location.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {SEASON_BASE.map((s) => {
                    const active = selectedSeasons.includes(s.key);
                    const desc = getSeasonDesc(s.key, currentCountry, currentLocationName);
                    return (
                      <button
                        key={s.key}
                        onClick={() => toggleSeason(s.key)}
                        className="flex items-start gap-3 p-4 rounded-xl border text-left cursor-pointer transition-all"
                        style={{
                          background: active ? `color-mix(in srgb, ${s.color} 10%, var(--color-surface))` : "var(--color-surface-subtle)",
                          borderColor: active ? s.color : "var(--color-surface-border)",
                          borderWidth: active ? 2 : 1,
                        }}
                      >
                        <div
                          className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0"
                          style={{ background: active ? `color-mix(in srgb, ${s.color} 20%, transparent)` : "var(--color-surface-muted)" }}
                        >
                          <i className={`${s.icon} text-base`} style={{ color: active ? s.color : "var(--color-ink-faint)" }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold" style={{ color: active ? s.color : "var(--color-ink)" }}>{s.label}</p>
                          <p className="text-[10px] leading-snug mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{desc}</p>
                        </div>
                        {active && (
                          <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: s.color }}>
                            <i className="ri-check-line text-[9px] text-white" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() => setSelectedSeasons(selectedSeasons.length === 4 ? [] : (["summer", "autumn", "winter", "spring"] as SeasonKey[]))}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-all"
                  style={{
                    background: selectedSeasons.length === 4 ? "color-mix(in srgb, var(--color-success) 8%, var(--color-surface))" : "var(--color-surface-subtle)",
                    borderColor: selectedSeasons.length === 4 ? "var(--color-success)" : "var(--color-surface-border)",
                    color: selectedSeasons.length === 4 ? "var(--color-success)" : "var(--color-ink-muted)",
                  }}
                >
                  <i className="ri-calendar-line text-xs" />
                  {selectedSeasons.length === 4 ? "All year selected" : "Select all (all year)"}
                </button>
              </div>
            )}

            {/* STEP 3: Autonomy */}
            {step === "autonomy" && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                    How long are your typical trips at this location?
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    Trip length drives battery autonomy sizing. Set this per season to get precise sizing.
                  </p>
                </div>

                <div
                  className="flex items-start gap-2.5 p-3 rounded-xl border"
                  style={{ background: "color-mix(in srgb, var(--color-travel) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-travel) 20%, var(--color-border))" }}
                >
                  <i className="ri-robot-2-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-travel)" }} />
                  <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    <strong style={{ color: "var(--color-ink)" }}>Watt:</strong> Setting trip length per season means I can size your battery for winter weekend trips vs. summer full-time stays — not just a one-size-fits-all answer.
                  </p>
                </div>

                <div className="space-y-3">
                  {(selectedSeasons.length > 0 ? SEASON_BASE.filter((s) => selectedSeasons.includes(s.key)) : SEASON_BASE).map((s) => {
                    const current = seasonAutonomy[s.key] ?? "weekend";
                    return (
                      <div key={s.key} className="rounded-xl border overflow-hidden" style={{ borderColor: `color-mix(in srgb, ${s.color} 25%, var(--color-surface-border))` }}>
                        <div className="flex items-center gap-2.5 px-4 py-2.5" style={{ background: `color-mix(in srgb, ${s.color} 8%, var(--color-surface))` }}>
                          <i className={`${s.icon} text-sm flex-shrink-0`} style={{ color: s.color }} />
                          <p className="text-xs font-extrabold" style={{ color: s.color }}>{s.label}</p>
                        </div>
                        <div className="flex gap-1 p-2" style={{ background: "var(--color-surface-subtle)" }}>
                          {AUTONOMY_OPTIONS.map((opt) => {
                            const active = current === opt.key;
                            return (
                              <button
                                key={opt.key}
                                onClick={() => setSeasonAutonomy((prev) => ({ ...prev, [s.key]: opt.key as "weekend" | "week" | "fulltime" }))}
                                className="flex-1 flex flex-col items-center gap-0.5 py-2.5 px-1 rounded-lg text-center cursor-pointer transition-all"
                                style={{
                                  background: active ? `color-mix(in srgb, ${s.color} 12%, var(--color-surface))` : "transparent",
                                  border: active ? `2px solid ${s.color}` : "2px solid transparent",
                                }}
                              >
                                <i className={`${opt.icon} text-sm`} style={{ color: active ? s.color : "var(--color-ink-faint)" }} />
                                <p className="text-[10px] font-bold" style={{ color: active ? s.color : "var(--color-ink-muted)" }}>{opt.label}</p>
                                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{opt.desc}</p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP: Solar Context (shade risk only — non-moving rigs) */}
            {step === "solar_context" && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                    Shade risk at this location
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    For a fixed installation, the amount of shade the location gets directly affects your solar yield. Set this to get accurate forecasts.
                  </p>
                </div>

                <div
                  className="flex items-start gap-2.5 p-3 rounded-xl border"
                  style={{ background: "color-mix(in srgb, var(--color-travel) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-travel) 20%, var(--color-border))" }}
                >
                  <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-travel)" }} />
                  <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    Panel tilt, mount type, and azimuth are configured per-array in your Components tab — they apply to all locations. Shade risk is location-specific since trees, hills, and buildings vary where you park.
                  </p>
                </div>

                {/* Shade risk */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-muted)" }}>
                    <i className="ri-contrast-line mr-1" />Shade risk at this location
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { key: "none", label: "No shade", icon: "ri-sun-fill", color: "#c8860a", desc: "Full sun all day, no obstructions" },
                      { key: "light", label: "Light shade", icon: "ri-sun-line", color: "#6b8e5a", desc: "Brief shade from trees or structures" },
                      { key: "moderate", label: "Moderate shade", icon: "ri-cloud-line", color: "#a0522d", desc: "Partial shading during parts of day" },
                      { key: "heavy", label: "Heavy shade", icon: "ri-cloud-fill", color: "#5a7a96", desc: "Significant obstruction from surroundings" },
                    ].map((opt) => {
                      const active = shadeRisk === opt.key;
                      return (
                        <button
                          key={opt.key}
                          onClick={() => setShadeRisk(opt.key)}
                          className="flex items-start gap-3 p-3.5 rounded-xl border text-left cursor-pointer transition-all"
                          style={{
                            background: active ? `color-mix(in srgb, ${opt.color} 10%, var(--color-surface))` : "var(--color-surface-subtle)",
                            borderColor: active ? opt.color : "var(--color-surface-border)",
                            borderWidth: active ? 2 : 1,
                          }}
                        >
                          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: active ? `color-mix(in srgb, ${opt.color} 15%, transparent)` : "var(--color-surface-muted)" }}>
                            <i className={`${opt.icon} text-sm`} style={{ color: active ? opt.color : "var(--color-ink-faint)" }} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold" style={{ color: active ? opt.color : "var(--color-ink)" }}>{opt.label}</p>
                            <p className="text-[9px] leading-snug mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{opt.desc}</p>
                          </div>
                          {active && (
                            <div className="w-4 h-4 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5" style={{ background: opt.color }}>
                              <i className="ri-check-line text-[8px] text-white" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {shadeRisk === "moderate" && (
                    <div className="flex items-start gap-2 p-3 rounded-xl border mt-3" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" }}>
                      <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                      <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                        <strong style={{ color: "var(--color-ink)" }}>Moderate is the default</strong> — confirm your actual shade level to remove the “default shade” item from your health check.
                      </p>
                    </div>
                  )}
                  {shadeRisk !== "moderate" && (
                    <div className="flex items-start gap-2 p-3 rounded-xl border mt-3" style={{ background: "color-mix(in srgb, var(--color-success) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-success) 20%, var(--color-border))" }}>
                      <i className="ri-check-double-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-success)" }} />
                      <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                        <strong style={{ color: "var(--color-ink)" }}>Great:</strong> You&apos;ve confirmed shade risk — solar forecasts will be more accurate and your health score will improve.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STEP 4: Home base / active location */}
            {step === "home_base" && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                    How should this location be used?
                  </h3>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    You can have one active location and one home base. They can be different locations.
                  </p>
                </div>

                {/* Active location toggle */}
                <div
                  className="rounded-xl border overflow-hidden cursor-pointer"
                  style={{
                    borderColor: makeActive ? "var(--color-travel)" : "var(--color-surface-border)",
                    borderWidth: makeActive ? 2 : 1,
                    background: makeActive ? "color-mix(in srgb, var(--color-travel) 5%, var(--color-surface))" : "var(--color-surface-subtle)",
                  }}
                  onClick={() => setMakeActive((v) => !v)}
                >
                  <div className="flex items-start gap-3 p-4">
                    <div
                      className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                      style={{ background: makeActive ? "color-mix(in srgb, var(--color-travel) 15%, transparent)" : "var(--color-surface-muted)" }}
                    >
                      <i className="ri-map-pin-range-line text-lg" style={{ color: makeActive ? "var(--color-travel)" : "var(--color-ink-faint)" }} />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-bold" style={{ color: makeActive ? "var(--color-travel)" : "var(--color-ink)" }}>Make this the active location</p>
                        <div
                          className="w-10 h-5 rounded-full relative flex-shrink-0 transition-all"
                          style={{ background: makeActive ? "var(--color-travel)" : "var(--color-surface-muted)", border: `1px solid ${makeActive ? "var(--color-travel)" : "var(--color-surface-border)"}` }}
                        >
                          <div
                            className="absolute top-0.5 w-4 h-4 rounded-full transition-all"
                            style={{ background: "#fff", left: makeActive ? "calc(100% - 18px)" : "2px", boxShadow: "0 1px 3px rgba(0,0,0,0.2)" }}
                          />
                        </div>
                      </div>
                      <p className="text-[11px] leading-relaxed mt-1" style={{ color: "var(--color-ink-muted)" }}>
                        The <strong>active location</strong> is where your rig is right now. It drives real-time solar forecasts, weather data, and trip calculations. Switching active location changes the solar predictions shown on your dashboard — but not your home base.
                      </p>
                      {makeActive && (
                        <p className="text-[10px] mt-1.5 font-bold" style={{ color: "var(--color-travel)" }}>
                          <i className="ri-information-line mr-1" />
                          This will become your current active location
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Home base toggle */}
                <div
                  className="rounded-xl border overflow-hidden cursor-pointer"
                  style={{
                    borderColor: makeHomeBase ? "var(--color-success)" : "var(--color-surface-border)",
                    borderWidth: makeHomeBase ? 2 : 1,
                    background: makeHomeBase ? "color-mix(in srgb, var(--color-success) 5%, var(--color-surface))" : "var(--color-surface-subtle)",
                  }}
                  onClick={() => setMakeHomeBase((v) => !v)}
                >
                  <div className="flex items-start gap-3 p-4">
                    <div
                      className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                      style={{ background: makeHomeBase ? "color-mix(in srgb, var(--color-success) 15%, transparent)" : "var(--color-surface-muted)" }}
                    >
                      <i className="ri-home-heart-line text-lg" style={{ color: makeHomeBase ? "var(--color-success)" : "var(--color-ink-faint)" }} />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-bold" style={{ color: makeHomeBase ? "var(--color-success)" : "var(--color-ink)" }}>Set as home base</p>
                        <div
                          className="w-10 h-5 rounded-full relative flex-shrink-0 transition-all"
                          style={{ background: makeHomeBase ? "var(--color-success)" : "var(--color-surface-muted)", border: `1px solid ${makeHomeBase ? "var(--color-success)" : "var(--color-surface-border)"}` }}
                        >
                          <div
                            className="absolute top-0.5 w-4 h-4 rounded-full transition-all"
                            style={{ background: "#fff", left: makeHomeBase ? "calc(100% - 18px)" : "2px", boxShadow: "0 1px 3px rgba(0,0,0,0.2)" }}
                          />
                        </div>
                      </div>
                      <p className="text-[11px] leading-relaxed mt-1" style={{ color: "var(--color-ink-muted)" }}>
                        Your <strong>home base</strong> is where your rig lives when not in use — typically your house, garage, or storage. It&apos;s used for maintenance reminders, insurance, and long-term planning. You can only have one home base. A rig can be your home base but not your active location (e.g. it&apos;s in storage).
                      </p>
                      {/* Regional context note */}
                      {makeHomeBase && currentCountry && (currentRegulation || currentShorePower) && (
                        <div className="mt-2 p-2.5 rounded-lg" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)" }}>
                          <p className="text-[10px] font-bold mb-1" style={{ color: "var(--color-success)" }}>
                            <i className="ri-global-line mr-1" />Regional settings
                          </p>
                          <div className="flex flex-wrap gap-x-2 gap-y-0.5">
                            {currentRegulation && (
                              <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>
                                {currentRegulation}
                              </span>
                            )}
                            {currentShorePower && (
                              <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>
                                {currentShorePower.voltage}V / {currentShorePower.inlet}
                              </span>
                            )}
                          </div>
                          <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                            Your home base sets regional regulations, shore power defaults, and electrical standards.
                          </p>
                        </div>
                      )}
                      {makeHomeBase && locationProfiles.filter(p => p.systemId === system.id && p.isHome && p.id !== editingProfile?.id).length > 0 && (
                        <p className="text-[10px] mt-1.5 font-bold" style={{ color: "var(--color-warning)" }}>
                          <i className="ri-alert-line mr-1" />
                          This will replace your existing home base
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  className="flex items-start gap-2.5 p-3 rounded-xl border"
                  style={{ background: "color-mix(in srgb, var(--color-travel) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-travel) 20%, var(--color-border))" }}
                >
                  <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-travel)" }} />
                  <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    Active location and home base are independent — your rig can be at a campsite (active) while still having your home as the home base.
                  </p>
                </div>
              </div>
            )}

            {/* STEP 5: Regional Theme */}
            {step === "theme" && (() => {
              // Read from editing profile first (themePaletteId now persists to DB),
              // then fall back to global localStorage palette
              const savedProfilePaletteId = editingProfile?.themePaletteId ?? undefined;
              const currentId = savedProfilePaletteId ?? loadSavedPaletteId();
              const currentPalette = resolvePaletteById(currentId);
              const newPalette = (() => {
                if (!themeSuggestion) return null;
                return resolvePaletteById(themeSuggestion.paletteId);
              })();

              if (!shouldShowThemeStep || !newPalette) {
                return (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                        Regional colours
                      </h3>
                      <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                        Your current theme is already a match for this region. No changes needed.
                      </p>
                    </div>
                    <div className="rounded-xl border p-4" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
                      <div className="flex items-center gap-2">
                        <i className="ri-check-double-line text-sm" style={{ color: "var(--color-success)" }} />
                        <p className="text-xs font-bold" style={{ color: "var(--color-success)" }}>No theme change required</p>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                      Regional colour theme
                    </h3>
                    <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                      {themeSuggestion.regionLabel} has a different regional colour palette. Would you like to switch?
                    </p>
                  </div>

                  {/* Side-by-side comparison */}
                  <div className="grid grid-cols-2 gap-3">
                    {/* Current */}
                    <div className="rounded-xl overflow-hidden border" style={{ borderColor: "var(--color-surface-border)" }}>
                      <div className="h-8 flex">
                        {currentPalette
                          ? [currentPalette.c1, currentPalette.c2, currentPalette.c3, currentPalette.c5, currentPalette.c6].map((c, i) => (
                              <div key={i} className="flex-1" style={{ background: c }} />
                            ))
                          : <div className="flex-1" style={{ background: "var(--color-surface-muted)" }} />
                        }
                      </div>
                      <div className="px-3 py-2.5" style={{ background: "var(--color-card)" }}>
                        <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--color-ink-faint)" }}>
                          Your current theme
                        </p>
                        <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                          {currentPalette?.name ?? "Default"}
                        </p>
                      </div>
                    </div>

                    {/* New */}
                    <div className="rounded-xl overflow-hidden border" style={{ borderColor: newPalette ? `${newPalette.c1}35` : "var(--color-surface-border)" }}>
                      <div className="h-8 flex">
                        {[newPalette.c1, newPalette.c2, newPalette.c3, newPalette.c5, newPalette.c6].map((c, i) => (
                          <div key={i} className="flex-1" style={{ background: c }} />
                        ))}
                      </div>
                      <div className="px-3 py-2.5" style={{ background: newPalette ? `${newPalette.c1}0c` : "var(--color-card)" }}>
                        <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: newPalette?.c1 ?? "var(--color-ink-faint)" }}>
                          {themeSuggestion?.regionLabel} theme
                        </p>
                        <p className="text-xs font-bold" style={{ color: newPalette?.c1 ?? "var(--color-ink)" }}>
                          {newPalette?.name}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Choice buttons */}
                  <div className="flex gap-2">
                    <button
                      onClick={() => setSwitchTheme(true)}
                      className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold cursor-pointer transition-all text-white"
                      style={{ background: newPalette.c1, border: switchTheme ? `2px solid ${newPalette.c1}` : "2px solid transparent" }}
                    >
                      {switchTheme && <i className="ri-check-line text-[10px]" />}
                      Switch to {newPalette.name}
                    </button>
                    <button
                      onClick={() => setSwitchTheme(false)}
                      className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold border cursor-pointer transition-all"
                      style={{
                        background: !switchTheme ? "color-mix(in srgb, var(--color-ink) 6%, var(--color-surface))" : "var(--color-surface-subtle)",
                        borderColor: !switchTheme ? "var(--color-ink-muted)" : "var(--color-surface-border)",
                        color: "var(--color-ink-muted)",
                      }}
                    >
                      {!switchTheme && <i className="ri-check-line text-[10px]" />}
                      Keep current
                    </button>
                  </div>

                  <div
                    className="flex items-start gap-2 p-3 rounded-xl border"
                    style={{ background: "color-mix(in srgb, var(--color-travel) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-travel) 20%, var(--color-border))" }}
                  >
                    <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-travel)" }} />
                    <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                      You can always change your theme later from the colour picker. This is just a suggestion based on your new location.
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* STEP 6: Summary */}
            {step === "summary" && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>
                    Your location setup for {displayName}
                  </h3>
                  <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Review and save — ERA5 data will start computing immediately.</p>
                </div>

                {/* Theme consent banner */}
                {showThemeConsent && themePaletteId && (
                  <div className="mb-2">
                    <RegionalThemeConsentBanner
                      suggestedPaletteId={themePaletteId}
                      regionLabel={themeRegionLabel}
                      onSwitch={() => setShowThemeConsent(false)}
                      onKeep={() => setShowThemeConsent(false)}
                      compact={true}
                    />
                  </div>
                )}

                <div className="space-y-2.5">
                  {/* Location */}
                  <div
                    className="flex items-start gap-3 p-4 rounded-xl border"
                    style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}
                  >
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-travel) 12%, transparent)" }}>
                      <i className="ri-map-pin-line text-sm" style={{ color: "var(--color-travel)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Location</p>
                      <p className="text-[11px] mt-0.5 truncate font-bold" style={{ color: "var(--color-ink)" }}>
                        {friendlyName.trim() || locationResult?.name || editingProfile?.name || "Not set"}
                      </p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                        {locationResult?.name ?? editingProfile?.locationName ?? ""}
                      </p>
                      {locationResult && (
                        <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                          {locationResult.lat.toFixed(3)}°, {locationResult.lon.toFixed(3)}° · ERA5 applicable
                        </p>
                      )}
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        {makeHomeBase && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)" }}>
                            <i className="ri-home-heart-line mr-0.5 text-[8px]" />Home base
                          </span>
                        )}
                        {makeActive && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-travel) 12%, transparent)", color: "var(--color-travel)" }}>
                            <i className="ri-map-pin-range-line mr-0.5 text-[8px]" />Active location
                          </span>
                        )}
                      </div>
                    </div>
                    <button onClick={() => setStep("location")} className="text-[9px] font-bold cursor-pointer flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>Edit</button>
                  </div>

                  {/* Autonomy */}
                  <div
                    className="rounded-xl border overflow-hidden"
                    style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}
                  >
                    <div className="flex items-center justify-between px-3 py-2 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-travel) 12%, transparent)" }}>
                          <i className="ri-timer-line text-sm" style={{ color: "var(--color-travel)" }} />
                        </div>
                        <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Trip Length per Season</p>
                      </div>
                      <button onClick={() => setStep("autonomy")} className="text-[9px] font-bold cursor-pointer flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>Edit</button>
                    </div>
                    <div className="px-3 py-2 grid grid-cols-2 gap-1.5">
                      {SEASON_BASE.filter((s) => selectedSeasons.length === 0 || selectedSeasons.includes(s.key)).map((s) => {
                        const opt = AUTONOMY_OPTIONS.find((o) => o.key === (seasonAutonomy[s.key] ?? "weekend"));
                        return (
                          <div key={s.key} className="flex items-center gap-1.5 p-2 rounded-lg" style={{ background: `color-mix(in srgb, ${s.color} 6%, var(--color-surface))` }}>
                            <i className={`${s.icon} text-[10px] flex-shrink-0`} style={{ color: s.color }} />
                            <div className="min-w-0">
                              <p className="text-[9px] font-bold" style={{ color: s.color }}>{s.label}</p>
                              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{opt?.label ?? "Weekend"}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Seasons */}
                  <div
                    className="flex items-start gap-3 p-4 rounded-xl border"
                    style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}
                  >
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
                      <i className="ri-calendar-2-line text-sm" style={{ color: "var(--color-build)" }} />
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Travel Seasons</p>
                      {selectedSeasons.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {selectedSeasons.length === 4 ? (
                            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)" }}>All year</span>
                          ) : (
                            selectedSeasons.map((s) => {
                              const cfg = SEASON_BASE.find((c) => c.key === s);
                              return (
                                <span key={s} className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${cfg?.color ?? "#888"}18`, color: cfg?.color ?? "#888" }}>
                                  <i className={`${cfg?.icon} mr-0.5 text-[8px]`} />{cfg?.label}
                                </span>
                              );
                            })
                          )}
                        </div>
                      ) : (
                        <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>No seasons selected</p>
                      )}
                    </div>
                    <button onClick={() => setStep("seasons")} className="text-[9px] font-bold cursor-pointer flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>Edit</button>
                  </div>

                  {/* Solar Context */}
                  <div
                    className="flex items-start gap-3 p-4 rounded-xl border"
                    style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}
                  >
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
                      <i className="ri-sun-line text-sm" style={{ color: "var(--color-build)" }} />
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Solar Context</p>
                      <div className="flex flex-wrap gap-x-2 gap-y-0.5 mt-1">
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)", color: "var(--color-build)" }}>
                          {mountType === "flat" ? "Flat" : mountType === "tilt" ? "Tilt" : mountType === "standoff" ? "Standoff" : "Portable"}
                        </span>
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>
                          {tiltAngle}&deg; · {azimuth === 0 ? "N" : azimuth === 90 ? "E" : azimuth === 180 ? "S" : "W"}
                        </span>
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>
                          {shadeRisk === "none" ? "No shade" : shadeRisk === "light" ? "Light shade" : shadeRisk === "heavy" ? "Heavy shade" : "Moderate shade"}
                        </span>
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>
                          {soilingLevel}
                        </span>
                      </div>
                    </div>
                    <button onClick={() => setStep("solar_context")} className="text-[9px] font-bold cursor-pointer flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>Edit</button>
                  </div>

                  {/* Theme */}
                  {shouldShowThemeStep && (
                    <div
                      className="flex items-start gap-3 p-4 rounded-xl border"
                      style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}
                    >
                      <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-travel) 12%, transparent)" }}>
                        <i className="ri-palette-line text-sm" style={{ color: "var(--color-travel)" }} />
                      </div>
                      <div className="flex-1">
                        <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Regional Theme</p>
                        <div className="flex items-center gap-2 mt-1">
                          {switchTheme ? (
                            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)" }}>
                              <i className="ri-check-line mr-0.5 text-[8px]" />Switching to {themeSuggestion?.regionLabel} theme
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>
                              Keeping current theme
                            </span>
                          )}
                        </div>
                      </div>
                      <button onClick={() => setStep("theme")} className="text-[9px] font-bold cursor-pointer flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>Edit</button>
                    </div>
                  )}
                </div>

                {/* Watt ERA5 context */}
                <div
                  className="flex items-start gap-3 p-4 rounded-xl border"
                  style={{ background: "color-mix(in srgb, var(--color-travel) 5%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-travel) 20%, var(--color-border))" }}
                >
                  <i className="ri-robot-2-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-travel)" }} />
                  <div className="flex-1">
                    <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>Watt says:</p>
                    <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                      Once saved I&apos;ll pull ERA5 data for this location. Your solar forecasts, autonomy calculations, and health score will all be based on real climate data.
                    </p>
                    <button
                      onClick={() => openWatt({ prefill: `I've set my home base for ${displayName}. What should I check next for solar and battery sizing?`, page: "rig-hub" })}
                      className="flex items-center gap-1 mt-2 text-[10px] font-bold cursor-pointer"
                      style={{ color: "var(--color-travel)" }}
                    >
                      Ask Watt what to check next <i className="ri-arrow-right-line text-[9px]" />
                    </button>
                  </div>
                </div>

                {savedSuccessfully && (
                  <div
                    className="flex items-center gap-2 p-3 rounded-xl border"
                    style={{ background: "color-mix(in srgb, var(--color-success) 8%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-success) 30%, var(--color-border))" }}
                  >
                    <i className="ri-check-double-line text-sm flex-shrink-0" style={{ color: "var(--color-success)" }} />
                    <p className="text-xs font-bold" style={{ color: "var(--color-success)" }}>Location saved — ERA5 data computing now!</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div
            className="flex items-center justify-between gap-3 px-5 py-4 border-t flex-shrink-0"
            style={{ borderColor: "var(--color-surface-border)" }}
          >
            {!isFirst ? (
              <button
                onClick={handleBack}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-subtle)" }}
              >
                <i className="ri-arrow-left-line text-xs" />
                Back
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              {!isLast && step !== "choose" && (
                <button
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  Cancel
                </button>
              )}

              {step === "choose" ? (
                <button
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
                  style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-subtle)" }}
                >
                  Cancel
                </button>
              ) : isLast ? (
                <button
                  onClick={handleSave}
                  disabled={saving || !locationResult}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 disabled:opacity-50"
                  style={{ background: "var(--color-travel)" }}
                >
                  {saving ? (
                    <><i className="ri-loader-4-line animate-spin text-xs" /> Saving...</>
                  ) : savedSuccessfully ? (
                    <><i className="ri-check-line text-xs" /> Saved — Close</>
                  ) : (
                    <><i className="ri-check-line text-xs" /> {mode === "edit" ? "Update location" : "Save location"}</>
                  )}
                </button>
              ) : (
                <button
                  onClick={handleNext}
                  disabled={(step === "location" && !canProceedLocation) || (step === "seasons" && !canProceedSeasons)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 disabled:opacity-50"
                  style={{ background: "var(--color-travel)" }}
                >
                  Continue
                  <i className="ri-arrow-right-line text-xs" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </Portal>
  );
}