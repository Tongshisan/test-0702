import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import {
  OffGridSystem,
  LocationProfile,
  SYSTEM_TYPE_META,
  loadLocationProfilesAsync,
  upsertLocationProfileAsync,
  deleteLocationProfileAsync,
  upsertSystemAsync,
  generateId,
} from "@/lib/systemData";
import { useToast } from "@/contexts/ToastContext";
import { type LocationResult } from "@/components/feature/UnifiedLocationPicker";
import Portal from "@/components/base/Portal";
import SeasonalPerformance from "./SeasonalPerformance";
import LocationEraChart from "./LocationEraChart";
import { useWizardRegionDetection } from "@/hooks/useWizardRegionDetection";
import { useSeasonIntel } from "@/hooks/useSeasonIntel";
import { supabase } from "@/lib/supabase";
import { broadcastLocationChange, toEffectiveLocation } from "@/hooks/useCurrentLocation";
import { fetchSolarProfile, getWorstMonthInSeasons } from "@/lib/solarApi";
import { getSuggestedPaletteForLocation, shouldPromptThemeChange } from "@/components/feature/RegionalThemeConsentBanner";
import { PALETTES, applyPaletteWithTransition } from "@/lib/palette";
import { usePreviousStable } from "@/hooks/usePrevious";

// Extracted components
import SeasonConditionCard, { SEASONS } from "./SeasonConditionCard";
import CompactLocationCard from "./CompactLocationCard";
import HomeSwitchConfirmModal from "./HomeSwitchConfirmModal";
import InlineEditForm from "./InlineEditForm";
import DeleteLocationWizard from "./DeleteLocationWizard";
import { useSizingContext } from "../hooks/useSizingContext";
import AskWattTabSection from "./AskWattTabSection";
import LocationCopilotModal from "./LocationCopilotModal";
import RigTabShell from "./RigTabShell";
import PageHelpDrawer, { HelpButton } from "@/components/feature/PageHelpDrawer";
import { RIG_HUB_TAB_HELP } from "./RigHubHelpTab";

// ── Country lookup maps ────────────────────────────────────────────────────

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

// ── Palette ──
const P = {
  bg: "var(--color-card)",
  surface: "var(--color-surface)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "var(--color-build)",
  aSoft: "color-mix(in srgb, var(--color-build) 6%, transparent)",
  ok: "var(--color-success)",
  okBg: "color-mix(in srgb, var(--color-success) 6%, transparent)",
  warn: "var(--color-warning)",
  warnBg: "color-mix(in srgb, var(--color-warning) 6%, transparent)",
  critical: "var(--color-danger)",
  criticalBg: "color-mix(in srgb, var(--color-danger) 6%, transparent)",
};

interface Props {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  onLocationChanged: () => void;
  dailyWh?: number;
  loadProfile?: import("@/pages/rig-hub/loads/data").SavedLoadProfile | null;
  loadsCount?: number;
  detectedRegionLabel?: string | null;
  /** Per-season demand map (panel-level, includes parasiticWh) — from page.tsx */
  seasonalDemandMap?: Record<string, number>;
}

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

export default function RigContextTab({ system, locationProfile, onLocationChanged, dailyWh = 0, loadProfile, loadsCount = 0, detectedRegionLabel: _detectedRegionLabel, seasonalDemandMap }: Props) {
  const { showToast } = useToast();
  const meta = SYSTEM_TYPE_META[system.type];
  const wizardDetection = useWizardRegionDetection();

  const activeRegionId = useMemo(() => {
    if (!locationProfile?.lat || !locationProfile?.lon) return null;
    const country = locationProfile.country?.toLowerCase();
    if (!country) return null;
    if (country === "au" || country === "australia") return "au-nsw";
    if (country === "nz" || country === "new zealand") return "nz-ni";
    if (country === "gb" || country === "uk" || country === "united kingdom") return "uk-eng";
    if (country === "us" || country === "usa" || country === "united states") return "us-southwest";
    if (country === "ca" || country === "canada") return "ca-on";
    if (country === "za" || country === "south africa") return "za-wc";
    return null;
  }, [locationProfile?.lat, locationProfile?.lon, locationProfile?.country]);

  const seasonIntel = useSeasonIntel(activeRegionId, system.type);

  const [allProfiles, setAllProfiles] = useState<LocationProfile[]>([]);
  const [profilesLoading, setProfilesLoading] = useState(true);

  // ── Inline editing state ──
  const [isEditingActive, setIsEditingActive] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const helpContent = RIG_HUB_TAB_HELP.location;
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [editLoc, setEditLoc] = useState<LocationResult | null>(null);
  const [editName, setEditName] = useState("");
  const [editSeasons, setEditSeasons] = useState<string[]>([]);
  const [editSeasonalAutonomy, setEditSeasonalAutonomy] = useState<Record<string, number>>({});
  const [editSeasonalShade, setEditSeasonalShade] = useState<Record<string, "low" | "medium" | "high">>({});
  const [editHome, setEditHome] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editNameTouched, setEditNameTouched] = useState(false);

  // ── Delete wizard ──
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [deleteWizardOpen, setDeleteWizardOpen] = useState(false);
  const [deleteProfile, setDeleteProfile] = useState<LocationProfile | null>(null);
  const [locationCopilotOpen, setLocationCopilotOpen] = useState(false);

  // ── Switch confirm ──
  const [switchConfirmProfile, setSwitchConfirmProfile] = useState<LocationProfile | null>(null);
  const [isSwitching, setIsSwitching] = useState(false);
  const [showSwitchOverlay, setShowSwitchOverlay] = useState(false);

  // ── Theme toggle for switch modal ──
  const [switchTheme, setSwitchTheme] = useState(true);
  const [switchThemeSuggestion, setSwitchThemeSuggestion] = useState<{
    paletteId: string;
    regionLabel: string;
    paletteName: string;
    currentPaletteName: string;
    currentPaletteId: string;
    primaryColor: string;
  } | null>(null);

  // ── Home switch confirmation ──
  const [pendingHomeProfileId, setPendingHomeProfileId] = useState<string | null>(null);
  const [pendingHomeWasOn, setPendingHomeWasOn] = useState(false);

  const [era5Loading, setEra5Loading] = useState(false);
  const [seasonalLoading, setSeasonalLoading] = useState(false);
  const [maxWaitReached, setMaxWaitReached] = useState(false);
  const switchStartRef = useRef<number>(0);

  const [era5WorstMonth, setEra5WorstMonth] = useState<{ month: number; psh: number; monthName: string } | null>(null);
  const lastUpdatedProfileId = useRef<string | null>(null);

  const [isRecalculating, setIsRecalculating] = useState(false);

  const [profileEra5Data, setProfileEra5Data] = useState<Map<string, { psh: number; monthName: string }>>(new Map());
  const [sidebarEra5Loading, setSidebarEra5Loading] = useState(false);
  // ── Seasonal PSH for sidebar micro-display ──
  const [profileSeasonalPsh, setProfileSeasonalPsh] = useState<Map<string, Record<string, number>>>(new Map());

  const loadProfiles = useCallback(async () => {
    setProfilesLoading(true);
    const profiles = await loadLocationProfilesAsync(system.id);
    setAllProfiles(profiles);
    setProfilesLoading(false);
  }, [system.id]);

  useEffect(() => { loadProfiles(); }, [loadProfiles]);

  // ── Fetch ERA5 for all profiles in sidebar ──
  useEffect(() => {
    if (allProfiles.length === 0) return;
    const fetchAll = async () => {
      const needsFetch = allProfiles.filter(
        (p) => p.lat && p.lon && !profileEra5Data.has(p.id)
      );
      if (needsFetch.length === 0) return;
      setSidebarEra5Loading(true);
      const promises = needsFetch.map(async (profile) => {
        try {
          const tilt = profile.tilt ?? 0;
          const azimuth = profile.roofDirection ?? (profile.lat && profile.lat >= 0 ? 180 : 0);
          const solarProfile = await fetchSolarProfile(profile.lat!, profile.lon!, tilt, azimuth);
          // Get worst month in selected seasons for the card PSH display
          const worst = getWorstMonthInSeasons(solarProfile, profile.selectedSeasons ?? ["winter"]);
          // Get per-season PSH for the micro-row
          const seasonalPsh: Record<string, number> = {};
          for (const season of ["winter", "spring", "summer", "autumn"]) {
            const sm = getWorstMonthInSeasons(solarProfile, [season]);
            if (sm) seasonalPsh[season] = sm.psh;
          }
          return { id: profile.id, psh: worst?.psh ?? null, monthName: worst?.monthName ?? "", seasonalPsh };
        } catch { /* skip */ }
        return null;
      });
      const results = await Promise.all(promises);
      setProfileEra5Data((prev) => {
        const next = new Map(prev);
        for (const r of results) {
          if (r && r.psh != null) next.set(r.id, { psh: r.psh, monthName: r.monthName });
        }
        return next;
      });
      setProfileSeasonalPsh((prev) => {
        const next = new Map(prev);
        for (const r of results) {
          if (r && Object.keys(r.seasonalPsh).length > 0) next.set(r.id, r.seasonalPsh);
        }
        return next;
      });
      setSidebarEra5Loading(false);
    };
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allProfiles]);

  // ── Helpers for home management ──
  const homeProfile = useMemo(() => allProfiles.find((p) => p.isHome), [allProfiles]);

  const setHomeProfile = useCallback(async (profileId: string) => {
    try {
      // Try atomic edge function first
      const { data, error } = await supabase.functions.invoke("set-home-location", {
        body: { rigId: system.id, newHomeProfileId: profileId },
      });
      if (!error && data?.success) {
        loadProfiles();
        return;
      }
      console.warn("set-home-location edge function failed, falling back to loop:", error?.message);
    } catch {
      // Fall through to loop approach
    }

    // Fallback: iterate and upsert individually
    const updates: LocationProfile[] = [];
    for (const p of allProfiles) {
      if (p.isHome && p.id !== profileId) {
        updates.push({ ...p, isHome: false, updatedAt: new Date().toISOString() });
      }
    }
    const target = allProfiles.find((p) => p.id === profileId);
    if (target && !target.isHome) {
      updates.push({ ...target, isHome: true, updatedAt: new Date().toISOString() });
    }
    if (updates.length > 0) {
      for (const u of updates) {
        await upsertLocationProfileAsync(u);
      }
      loadProfiles();
    }
  }, [allProfiles, loadProfiles, system.id]);

  // ── Helper: init per-season state from a profile ──
  const initSeasonalState = useCallback((profile: LocationProfile) => {
    const sa: Record<string, number> = {};
    const ss: Record<string, "low" | "medium" | "high"> = {};
    for (const season of SEASONS.map((s) => s.key)) {
      sa[season] = (profile.seasonalAutonomy as Record<string, number> | undefined)?.[season]
        ?? profile.autonomyDays
        ?? 2;
      ss[season] = (profile.seasonalShadeRisk as Record<string, "low" | "medium" | "high"> | undefined)?.[season]
        ?? profile.shadeRisk
        ?? "medium";
    }
    setEditSeasonalAutonomy(sa);
    setEditSeasonalShade(ss);
  }, []);

  // ── Open inline edit ──
  const openEditActive = useCallback(() => {
    const profile = locationProfile ?? allProfiles[0];
    if (!profile) return;
    setEditLoc(profile.lat && profile.lon ? { name: profile.locationName || profile.name, lat: profile.lat, lon: profile.lon, country: profile.country ?? undefined } : null);
    setEditName(profile.name);
    setEditSeasons(profile.selectedSeasons ?? []);
    setEditHome(allProfiles.length <= 1 ? true : (profile.isHome ?? false));
    setEditNameTouched(false);
    initSeasonalState(profile);
    setIsEditingActive(true);
    setIsAddingNew(false);
  }, [locationProfile, allProfiles, initSeasonalState]);

  // ── Open inline add ──
  const openAddNew = useCallback(() => {
    setEditLoc(null);
    setEditName("");
    setEditSeasons([]);
    setEditHome(allProfiles.length === 0);
    setEditNameTouched(false);
    const defaultSA: Record<string, number> = {};
    const defaultSS: Record<string, "low" | "medium" | "high"> = {};
    for (const s of SEASONS.map((s) => s.key)) {
      defaultSA[s] = 2;
      defaultSS[s] = "medium";
    }
    setEditSeasonalAutonomy(defaultSA);
    setEditSeasonalShade(defaultSS);
    setIsAddingNew(true);
    setIsEditingActive(false);
  }, [allProfiles]);

  const cancelEdit = useCallback(() => {
    setIsEditingActive(false);
    setIsAddingNew(false);
    setEditLoc(null);
    setEditNameTouched(false);
  }, []);

  // ── Save inline edit ──
  const handleSaveEdit = useCallback(async () => {
    const profile = locationProfile ?? allProfiles[0];
    if (!profile) return;
    if (!editLoc) { showToast("Select a location first", "error"); return; }
    if (!editName.trim()) { showToast("Give this location a name", "error"); return; }
    if (editSeasons.length === 0) { showToast("Select at least one season", "error"); return; }

    setEditSaving(true);

    const mostUsedShade = editSeasons.length > 0 ? editSeasonalShade[editSeasons[0]] ?? "medium" : "medium";
    const legacyAutonomy = editSeasons.length > 0 ? editSeasonalAutonomy[editSeasons[0]] ?? 2 : 2;

    const updated: LocationProfile = {
      ...profile,
      name: editName.trim(),
      locationName: editLoc.name,
      lat: editLoc.lat,
      lon: editLoc.lon,
      country: editLoc.country ?? null,
      selectedSeasons: editSeasons,
      shadeRisk: mostUsedShade,
      autonomyDays: legacyAutonomy,
      seasonalAutonomy: editSeasonalAutonomy,
      seasonalShadeRisk: editSeasonalShade,
      isHome: allProfiles.length <= 1 ? true : editHome,
      updatedAt: new Date().toISOString(),
    };

    await upsertLocationProfileAsync(updated);

    if (editHome && !profile.isHome) {
      await setHomeProfile(profile.id);
    }

    broadcastLocationChange(toEffectiveLocation(null, updated));
    window.dispatchEvent(new CustomEvent("offgrid:rig-saved"));

    showToast("Location updated", "success");
    setIsEditingActive(false);
    setEditSaving(false);
    setEditNameTouched(false);
    loadProfiles();
    onLocationChanged();
  }, [locationProfile, allProfiles, editLoc, editName, editSeasons, editSeasonalAutonomy, editSeasonalShade, editHome, showToast, loadProfiles, onLocationChanged, setHomeProfile]);

  // ── Save inline add ──
  const handleSaveAdd = useCallback(async () => {
    if (!editLoc) { showToast("Select a location first", "error"); return; }
    if (!editName.trim()) { showToast("Give this location a name", "error"); return; }
    if (editSeasons.length === 0) { showToast("Select at least one season", "error"); return; }

    setEditSaving(true);
    const now = new Date().toISOString();

    const mostUsedShade = editSeasons.length > 0 ? editSeasonalShade[editSeasons[0]] ?? "medium" : "medium";
    const legacyAutonomy = editSeasons.length > 0 ? editSeasonalAutonomy[editSeasons[0]] ?? 2 : 2;

    const newProfile: LocationProfile = {
      id: generateId("loc"),
      systemId: system.id,
      name: editName.trim(),
      locationName: editLoc.name,
      lat: editLoc.lat,
      lon: editLoc.lon,
      country: editLoc.country ?? null,
      selectedSeasons: editSeasons,
      avgSunHours: 4.0,
      tilt: 0,
      roofDirection: editLoc.lat >= 0 ? 180 : 0,
      shadeRisk: mostUsedShade,
      selectedMount: "roof",
      selectedCharging: [],
      installationZones: [],
      autonomyDays: legacyAutonomy,
      seasonalAutonomy: editSeasonalAutonomy,
      seasonalShadeRisk: editSeasonalShade,
      isHome: allProfiles.length === 0 ? true : editHome,
      createdAt: now,
      updatedAt: now,
    };

    await upsertLocationProfileAsync(newProfile);

    if (editHome) {
      await setHomeProfile(newProfile.id);
    }

    if (allProfiles.length === 0) {
      const updatedSystem = {
        ...system,
        activeLocationProfileId: newProfile.id,
        updatedAt: new Date().toISOString(),
      };
      await upsertSystemAsync(updatedSystem);
      broadcastLocationChange(toEffectiveLocation(null, newProfile));
    }

    window.dispatchEvent(new CustomEvent("offgrid:rig-saved"));
    showToast("Location added", "success");
    setIsAddingNew(false);
    setEditSaving(false);
    setEditNameTouched(false);
    loadProfiles();
    onLocationChanged();
  }, [editLoc, editName, editSeasons, editSeasonalAutonomy, editSeasonalShade, editHome, system, allProfiles, showToast, loadProfiles, onLocationChanged, setHomeProfile]);

  // ── Derive active IDs early so callbacks below can safely reference them ──
  const currentActiveId = system.activeLocationProfileId ?? allProfiles[0]?.id;

  // ── Delete wizard handlers ──
  const handleDeleteClick = useCallback((profileId: string) => {
    const profile = allProfiles.find((p) => p.id === profileId);
    if (!profile) return;
    setDeleteProfile(profile);
    setDeleteWizardOpen(true);
  }, [allProfiles]);

  const executeDelete = useCallback(async (profileId: string) => {
    await deleteLocationProfileAsync(profileId);
    showToast("Location removed", "success");
    setConfirmDelete(null);
    setDeleteWizardOpen(false);
    loadProfiles();
    onLocationChanged();
  }, [loadProfiles, onLocationChanged, showToast]);

  const handleDeleteWizardConfirm = useCallback(async (opts: {
    newActiveId: string | null;
    newHomeId: string | null;
    switchTheme: boolean;
    newPaletteId: string | null;
  }) => {
    if (!deleteProfile) return;

    // 1. Reassign home base
    if (opts.newHomeId) {
      for (const p of allProfiles.filter((p) => p.isHome && p.id !== opts.newHomeId && p.id !== deleteProfile.id)) {
        await upsertLocationProfileAsync({ ...p, isHome: false, updatedAt: new Date().toISOString() });
      }
      const newHome = allProfiles.find((p) => p.id === opts.newHomeId);
      if (newHome && !newHome.isHome) {
        await upsertLocationProfileAsync({ ...newHome, isHome: true, updatedAt: new Date().toISOString() });
      }
    } else if (deleteProfile.isHome) {
      // Clear home from all
      for (const p of allProfiles.filter((p) => p.isHome && p.id !== deleteProfile.id)) {
        await upsertLocationProfileAsync({ ...p, isHome: false, updatedAt: new Date().toISOString() });
      }
    }

    // 2. Reassign active
    if (opts.newActiveId && opts.newActiveId !== system.activeLocationProfileId) {
      await upsertSystemAsync({ ...system, activeLocationProfileId: opts.newActiveId, updatedAt: new Date().toISOString() });
    }

    // 3. Apply theme switch
    if (opts.switchTheme && opts.newPaletteId) {
      const { savePalette, applyPalette, resolvePaletteById } = await import("@/lib/palette");
      const palette = resolvePaletteById(opts.newPaletteId);
      if (palette) {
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
            savePalette(opts.newPaletteId!);
            applyPalette(palette);
            window.dispatchEvent(new StorageEvent("storage", { key: "offgrid-palette", newValue: opts.newPaletteId!, storageArea: localStorage }));
            wiper.style.transition = "opacity 0.55s ease";
            wiper.style.opacity = "0";
            setTimeout(() => document.body.contains(wiper) && document.body.removeChild(wiper), 650);
          }, 400);
        });
      }
    }

    // 4. Delete the profile
    await deleteLocationProfileAsync(deleteProfile.id);
    showToast("Location removed", "success");
    setDeleteWizardOpen(false);
    setDeleteProfile(null);
    loadProfiles();
    onLocationChanged();
  }, [deleteProfile, allProfiles, system, showToast, loadProfiles, onLocationChanged]);

  const handleDeleteCancel = useCallback(() => {
    setDeleteWizardOpen(false);
    setDeleteProfile(null);
    setConfirmDelete(null);
  }, []);

  // ── Switch active ──
  const handleSetActive = useCallback((profileId: string) => {
    const profile = allProfiles.find((p) => p.id === profileId) ?? null;
    if (!profile) return;

    // Country change check for toast
    const oldProfile = allProfiles.find((p) => p.id === currentActiveId);
    const oldCountry = oldProfile?.country ?? null;
    const newCountry = profile.country ?? null;

    if (profile) setSwitchConfirmProfile(profile);

    // Store for potential toast after switch
    if (oldCountry && newCountry && oldCountry.toLowerCase() !== newCountry.toLowerCase()) {
      (window as unknown as Record<string, unknown>).__countryChangeToast = {
        oldCountry,
        newCountry,
        oldShorePower: getShorePowerDefault(oldCountry),
        newShorePower: getShorePowerDefault(newCountry),
      };
    } else {
      (window as unknown as Record<string, unknown>).__countryChangeToast = null;
    }
  }, [allProfiles, currentActiveId]);

  const handleConfirmSwitch = useCallback(async () => {
    if (!switchConfirmProfile) return;
    setSwitchConfirmProfile(null);
    setIsSwitching(true);
    setIsRecalculating(true);
    setShowSwitchOverlay(true);
    setMaxWaitReached(false);
    switchStartRef.current = Date.now();
    await new Promise((r) => setTimeout(r, 200));
    const updated = {
      ...system,
      activeLocationProfileId: switchConfirmProfile.id,
      updatedAt: new Date().toISOString(),
    };
    await upsertSystemAsync(updated);
    broadcastLocationChange(toEffectiveLocation(null, switchConfirmProfile));
    window.dispatchEvent(new CustomEvent("offgrid:rig-saved"));
    loadProfiles();
    onLocationChanged();

    // Country change toast
    const toastData = (window as unknown as Record<string, unknown>).__countryChangeToast as { oldCountry: string; newCountry: string; oldShorePower: { voltage: number; amps: number; inlet: string } | null; newShorePower: { voltage: number; amps: number; inlet: string } | null } | null;
    if (toastData) {
      const oldSP = toastData.oldShorePower;
      const newSP = toastData.newShorePower;
      const oldSPStr = oldSP ? `${oldSP.voltage}V / ${oldSP.inlet}` : "unknown";
      const newSPStr = newSP ? `${newSP.voltage}V / ${newSP.inlet}` : "unknown";
      showToast(
        `Active location changed to ${toastData.newCountry}. Shore power defaults now: ${newSPStr} (was ${oldSPStr})`,
        "info",
      );
      (window as unknown as Record<string, unknown>).__countryChangeToast = null;
    }
  }, [switchConfirmProfile, system, loadProfiles, onLocationChanged, showToast]);

  useEffect(() => {
    if (!isSwitching) return;
    setMaxWaitReached(false);
    const timer = setTimeout(() => setMaxWaitReached(true), 4000);
    return () => clearTimeout(timer);
  }, [isSwitching]);

  useEffect(() => {
    if (!isSwitching) return;
    const elapsed = Date.now() - switchStartRef.current;
    const minVisible = 600;
    const stillLoading = era5Loading || seasonalLoading;
    if (stillLoading && !maxWaitReached) return;
    const remaining = Math.max(0, minVisible - elapsed);
    const timer = setTimeout(() => {
      setIsSwitching(false);
      setIsRecalculating(false);
      setTimeout(() => setShowSwitchOverlay(false), 350);
    }, remaining);
    return () => clearTimeout(timer);
  }, [isSwitching, era5Loading, seasonalLoading, maxWaitReached]);

  const handleCancelSwitch = useCallback(() => {
    setSwitchConfirmProfile(null);
    setSwitchThemeSuggestion(null);
  }, []);

  // ── Theme detection for switch modal ──
  const resolveSwitchPaletteName = useCallback((id: string): string => {
    const p = PALETTES.find((pal) => pal.id === id);
    return p?.name ?? id;
  }, []);

  useEffect(() => {
    if (!switchConfirmProfile) {
      setSwitchThemeSuggestion(null);
      return;
    }
    const profileCountry = switchConfirmProfile.country;
    const profileLocationName = switchConfirmProfile.locationName;
    if (!profileCountry) {
      setSwitchThemeSuggestion(null);
      return;
    }
    const suggestion = getSuggestedPaletteForLocation(profileCountry, profileLocationName, undefined);
    if (suggestion && shouldPromptThemeChange(suggestion.paletteId)) {
      const currentId = localStorage.getItem("offgrid-palette") ?? "earthy";
      const suggestedPalette = PALETTES.find((p) => p.id === suggestion.paletteId);
      setSwitchThemeSuggestion({
        paletteId: suggestion.paletteId,
        regionLabel: suggestion.regionLabel,
        paletteName: suggestedPalette?.name ?? suggestion.paletteId,
        currentPaletteName: resolveSwitchPaletteName(currentId),
        currentPaletteId: currentId,
        primaryColor: suggestedPalette?.c1 ?? "var(--color-build)",
      });
      setSwitchTheme(true);
    } else {
      setSwitchThemeSuggestion(null);
    }
  }, [switchConfirmProfile, resolveSwitchPaletteName]);

  // ── Confirm from Portal modal (handles theme + actual switch) ──
  const handleModalConfirmSwitch = useCallback(async () => {
    if (!switchConfirmProfile) return;
    // Apply theme transition if opted in
    if (switchThemeSuggestion && switchTheme) {
      applyPaletteWithTransition(switchThemeSuggestion.paletteId);
      await new Promise((r) => setTimeout(r, 350));
    }
    // Clear the modal and proceed with the real switch
    setSwitchConfirmProfile(null);
    setSwitchThemeSuggestion(null);
    // Defer slightly so the modal closes before the heavy switch overlay appears
    await new Promise((r) => setTimeout(r, 100));
    handleConfirmSwitch();
  }, [switchConfirmProfile, switchThemeSuggestion, switchTheme, handleConfirmSwitch]);

  const activeProfile = locationProfile ?? allProfiles[0] ?? null;
  const currentActiveProfile = allProfiles.find((p) => p.id === currentActiveId) ?? null;

  const sizingContext = useSizingContext(system, activeProfile, dailyWh, seasonIntel);

  const frozenSizingContext = usePreviousStable(sizingContext, !isRecalculating);
  const displaySizingContext = isRecalculating ? (frozenSizingContext ?? sizingContext) : sizingContext;
  void displaySizingContext;

  const frozenActiveProfile = usePreviousStable(activeProfile, !isRecalculating);
  const displayActiveProfile = isRecalculating ? (frozenActiveProfile ?? activeProfile) : activeProfile;

  useEffect(() => {
    if (!era5WorstMonth || !activeProfile) return;
    if (lastUpdatedProfileId.current === activeProfile.id) return;
    const currentAvg = activeProfile.avgSunHours ?? null;
    if (currentAvg != null && Math.abs(currentAvg - era5WorstMonth.psh) < 0.05) return;
    const updatedProfile: LocationProfile = {
      ...activeProfile,
      avgSunHours: era5WorstMonth.psh,
      updatedAt: new Date().toISOString(),
    };
    upsertLocationProfileAsync(updatedProfile).catch(() => { /* noop */ });
    lastUpdatedProfileId.current = activeProfile.id;
  }, [era5WorstMonth, activeProfile]);

  const inactiveProfiles = useMemo(() => {
    const activeId = system.activeLocationProfileId ?? allProfiles[0]?.id;
    return allProfiles.filter((p) => p.id !== activeId);
  }, [allProfiles, system.activeLocationProfileId]);

  // ── Name suggestions ──
  const nameSuggestions = useMemo(() => {
    if (editName.trim().length > 0) return [];
    const locName = editLoc?.name ?? "";
    const existingNames = allProfiles.filter((p) => p.id !== (locationProfile?.id ?? allProfiles[0]?.id)).map((p) => p.name);
    return suggestNames(locName, editSeasons, existingNames);
  }, [editNameTouched, editName, editLoc, editSeasons, allProfiles, locationProfile]);

  const canSave = !!editLoc && editName.trim().length > 0 && editSeasons.length > 0;

  // ── Home toggle handler ──
  const handleHomeToggle = useCallback(() => {
    const targetProfileId = isAddingNew ? null : (locationProfile?.id ?? allProfiles[0]?.id);
    const existingHome = allProfiles.find((p) => p.isHome);
    const isOnlyLocation = allProfiles.length <= (isAddingNew ? 0 : 1);
    if (editHome && isOnlyLocation) return;
    if (editHome) { setEditHome(false); return; }
    if (!existingHome || existingHome.id === targetProfileId) { setEditHome(true); return; }
    setPendingHomeProfileId(existingHome.id);
    setPendingHomeWasOn(false);
  }, [isAddingNew, editHome, locationProfile, allProfiles]);

  // ── Callback props for InlineEditForm ──
  const handleNameChange = useCallback((val: string) => setEditName(val), []);
  const handleNameTouched = useCallback(() => setEditNameTouched(true), []);
  const handleLocSelect = useCallback((loc: LocationResult) => {
    setEditLoc(loc);
    if (!editNameTouched || !editName.trim()) {
      const suggestions = suggestNames(loc.name, editSeasons, allProfiles.map((p) => p.name));
      if (suggestions.length > 0) setEditName(suggestions[0]);
    }
  }, [editNameTouched, editName, editSeasons, allProfiles]);
  const handleLocClear = useCallback(() => setEditLoc(null), []);
  const handleSeasonToggle = useCallback((key: string) => {
    setEditSeasons((prev) => prev.includes(key) ? prev.filter((s) => s !== key) : [...prev, key]);
  }, []);
  const handleAutonomyChange = useCallback((key: string, days: number) => {
    setEditSeasonalAutonomy((prev) => ({ ...prev, [key]: days }));
  }, []);
  const handleShadeChange = useCallback((key: string, val: "low" | "medium" | "high") => {
    setEditSeasonalShade((prev) => ({ ...prev, [key]: val }));
  }, []);

  // ── Country/regulation info for active card ──
  const activeRegulation = getRegulation(displayActiveProfile?.country ?? activeProfile?.country ?? null);
  const activeShorePower = getShorePowerDefault(displayActiveProfile?.country ?? activeProfile?.country ?? null);

  const saveHandler = isAddingNew ? handleSaveAdd : handleSaveEdit;

  // nextDeleteProfileName no longer needed — wizard handles this

  return (
    <>
      <RigTabShell
      icon="ri-map-pin-2-line"
      title="Where does this rig live and travel?"
      description="Your locations drive all solar forecasts, seasonal autonomy, and trip planning. Add as many as you need."
      color={meta.color}
      headerAction={
        <div className="flex items-center gap-2">
          <button
            onClick={() => setLocationCopilotOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
            style={{ color: "var(--color-travel)", background: "color-mix(in srgb, var(--color-travel) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-travel) 20%, transparent)" }}
          >
            <i className="ri-robot-2-line text-xs" />
            {allProfiles.length === 0 ? "Add Location" : "Add / Edit Locations"}
          </button>
          <HelpButton onClick={() => setHelpOpen(true)} color={meta.color} />
        </div>
      }
    >

      {/* ── Transition overlay ── */}
      {showSwitchOverlay && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center pointer-events-none overflow-hidden">
          <div className="absolute inset-0 transition-opacity duration-500" style={{ background: "rgba(0,0,0,0.04)", backdropFilter: "blur(1px)", opacity: isSwitching ? 1 : 0 }} />
          <div className="absolute rounded-full transition-all duration-1000 ease-out" style={{ width: isSwitching ? "150vmax" : "0vmax", height: isSwitching ? "150vmax" : "0vmax", background: "radial-gradient(circle, var(--color-build) 0%, transparent 70%)", opacity: isSwitching ? 0.08 : 0 }} />
          <div className="relative flex flex-col items-center gap-3 transition-all duration-300" style={{ opacity: isSwitching ? 1 : 0, transform: isSwitching ? "scale(1)" : "scale(0.95)" }}>
            <div className="w-10 h-10 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "var(--color-build)", borderTopColor: "transparent" }} />
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Recalculating solar estimates...</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>All sizing, forecasts, and health scores update instantly</p>
          </div>
        </div>
      )}

      {/* ── Location switch confirmation modal (Portal + theme toggle) ── */}
      {switchConfirmProfile && (
        <Portal>
          <div className="fixed inset-0 z-[300] flex items-center justify-center" style={{ background: "rgba(0,0,0,0.4)" }}>
            <div className="rounded-2xl p-5 mx-4 max-w-sm w-full" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
              <div className="flex items-center gap-2.5 mb-3">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
                  <i className="ri-map-pin-time-line text-lg" style={{ color: "var(--color-warning)" }} />
                </div>
                <div>
                  <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Switch active location?</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                    Your solar estimates, autonomy, and health scores will update.
                  </p>
                </div>
              </div>

              {/* Warning block */}
              <div
                className="p-3 rounded-xl border mb-3"
                style={{
                  background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))",
                  borderColor: "color-mix(in srgb, var(--color-warning) 20%, var(--color-surface-border))",
                }}
              >
                <div className="flex items-start gap-2">
                  <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                  <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    <strong style={{ color: "var(--color-ink)" }}>This changes everything.</strong>{" "}
                    Your solar estimates, autonomy calculations, battery sizing, and health scoring will update to this location&apos;s climate data.
                  </p>
                </div>
              </div>

              {/* Current vs New */}
              <div className="flex items-center gap-3 mb-3">
                <div className="flex-1 p-3 rounded-xl border min-w-0" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
                  <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Current</p>
                  <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{currentActiveProfile?.name ?? "None"}</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                    {currentActiveProfile?.selectedSeasons?.length > 0 ? currentActiveProfile.selectedSeasons.join(" · ") : "No seasons selected"}
                  </p>
                </div>
                <i className="ri-arrow-right-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                <div className="flex-1 p-3 rounded-xl border min-w-0" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
                  <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>New</p>
                  <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{switchConfirmProfile?.name}</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                    {switchConfirmProfile?.selectedSeasons?.length > 0 ? switchConfirmProfile.selectedSeasons.join(" · ") : "No seasons selected"}
                  </p>
                </div>
              </div>

              {/* Theme switch section — shown when new location has a different theme */}
              {switchThemeSuggestion && (
                <div
                  className="mb-4 rounded-xl border overflow-hidden"
                  style={{
                    background: `linear-gradient(135deg, ${switchThemeSuggestion.primaryColor}10 0%, ${switchThemeSuggestion.primaryColor}05 100%)`,
                    borderColor: `${switchThemeSuggestion.primaryColor}30`,
                  }}
                >
                  <div className="px-3.5 pt-3 pb-2">
                    <div className="flex items-center gap-2 mb-2">
                      <div
                        className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                        style={{ background: `${switchThemeSuggestion.primaryColor}15` }}
                      >
                        <i className="ri-palette-line text-sm" style={{ color: switchThemeSuggestion.primaryColor }} />
                      </div>
                      <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                        Matching theme for {switchThemeSuggestion.regionLabel}
                      </p>
                    </div>

                    {/* Current vs Suggested swatches */}
                    <div className="flex items-center gap-2 mb-2">
                      <div className="flex-1 rounded-lg overflow-hidden border" style={{ borderColor: "var(--color-surface-border)" }}>
                        <div className="h-4 flex">
                          {(() => {
                            const cur = PALETTES.find((p) => p.id === switchThemeSuggestion.currentPaletteId);
                            return (cur ? [cur.c1, cur.c2, cur.c3, cur.c5, cur.c6] : ["#ccc"]).map((c, i) => (
                              <div key={i} className="flex-1" style={{ background: c }} />
                            ));
                          })()}
                        </div>
                        <div className="px-2 py-1">
                          <p className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Current</p>
                          <p className="text-[10px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>{switchThemeSuggestion.currentPaletteName}</p>
                        </div>
                      </div>

                      <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: `${switchThemeSuggestion.primaryColor}10` }}>
                        <i className="ri-arrow-right-line text-xs" style={{ color: switchThemeSuggestion.primaryColor }} />
                      </div>

                      <div className="flex-1 rounded-lg overflow-hidden border" style={{ borderColor: `${switchThemeSuggestion.primaryColor}30` }}>
                        <div className="h-4 flex">
                          {(() => {
                            const sug = PALETTES.find((p) => p.id === switchThemeSuggestion.paletteId);
                            return (sug ? [sug.c1, sug.c2, sug.c3, sug.c5, sug.c6] : ["#ccc"]).map((c, i) => (
                              <div key={i} className="flex-1" style={{ background: c }} />
                            ));
                          })()}
                        </div>
                        <div className="px-2 py-1" style={{ background: `${switchThemeSuggestion.primaryColor}08` }}>
                          <p className="text-[9px] font-bold" style={{ color: switchThemeSuggestion.primaryColor }}>Suggested</p>
                          <p className="text-[10px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>{switchThemeSuggestion.paletteName}</p>
                        </div>
                      </div>
                    </div>

                    {/* Toggle */}
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <div className="relative">
                        <input
                          type="checkbox"
                          checked={switchTheme}
                          onChange={(e) => setSwitchTheme(e.target.checked)}
                          className="sr-only"
                        />
                        <div
                          className="w-9 h-5 rounded-full transition-all"
                          style={{ background: switchTheme ? switchThemeSuggestion.primaryColor : "var(--color-surface-border)" }}
                        />
                        <div
                          className="absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform"
                          style={{ transform: switchTheme ? "translateX(16px)" : "translateX(0)" }}
                        />
                      </div>
                      <span className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>
                        Switch to {switchThemeSuggestion.paletteName} theme
                      </span>
                    </label>
                  </div>
                </div>
              )}

              {/* Info */}
              <div className="flex items-start gap-2 mb-4">
                <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-faint)" }} />
                <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
                  Your existing location profiles, trip plans, and saved campsites are preserved. Only the active sizing context changes.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleModalConfirmSwitch}
                  className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                  style={{ background: "var(--color-build)" }}
                >
                  <i className="ri-refresh-line text-[10px]" />Switch &amp; Recalculate
                </button>
                <button
                  onClick={handleCancelSwitch}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                  style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
                >
                  Keep Current
                </button>
              </div>
            </div>
          </div>
        </Portal>
      )}

      {/* ── Home switch confirmation modal ── */}
      <HomeSwitchConfirmModal
        isOpen={!!pendingHomeProfileId}
        existingHome={allProfiles.find((p) => p.id === pendingHomeProfileId) ?? null}
        newCountry={editLoc?.country ?? null}
        newLocationName={editLoc?.name ?? null}
        onConfirm={() => {
          setEditHome(true);
          setPendingHomeProfileId(null);
        }}
        onCancel={() => setPendingHomeProfileId(null)}
      />

      {/* ── Delete location wizard ── */}
      {deleteWizardOpen && deleteProfile && (
        <DeleteLocationWizard
          profile={deleteProfile}
          remainingProfiles={allProfiles.filter((p) => p.id !== deleteProfile.id)}
          currentActiveId={currentActiveId}
          onConfirm={handleDeleteWizardConfirm}
          onCancel={handleDeleteCancel}
        />
      )}

      {/* ── Empty state (no locations) ── */}
      {allProfiles.length === 0 && !profilesLoading && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: P.bg, borderColor: P.border }}>
          <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: P.border }}>
            <div>
              <p className="text-sm font-extrabold" style={{ color: P.ink }}>Locations</p>
              <p className="text-[10px]" style={{ color: P.inkFaint }}>Add a location to calibrate solar estimates</p>
            </div>
          </div>
          <div className="flex flex-col items-center justify-center py-12 text-center px-5">
            <div className="w-12 h-12 flex items-center justify-center rounded-xl mb-3" style={{ background: `color-mix(in srgb, ${meta.color} 10%, transparent)` }}>
              <i className="ri-map-pin-line text-xl" style={{ color: meta.color }} />
            </div>
            <p className="text-sm font-semibold mb-1" style={{ color: P.ink }}>No locations yet</p>
            {wizardDetection.detectedRegionLabel && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl mb-3" style={{ background: P.warnBg, border: `1px solid color-mix(in srgb, ${P.warn} 20%, transparent)` }}>
                <i className="ri-map-pin-time-line text-sm" style={{ color: P.warn }} />
                <div className="text-left">
                  <p className="text-xs font-bold" style={{ color: P.warn }}>Approximate: {wizardDetection.detectedRegionLabel}</p>
                  <p className="text-[10px]" style={{ color: P.inkMuted }}>Confirm this to get accurate solar estimates</p>
                </div>
              </div>
            )}
            <button
              onClick={openAddNew}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: meta.color }}
            >
              <i className="ri-map-pin-add-line" />
              Add First Location
            </button>
          </div>
        </div>
      )}

      {/* ── Skeleton while loading ── */}
      {profilesLoading && (
        <div className="space-y-5">
          <div className="rounded-2xl border overflow-hidden" style={{ background: P.bg, borderColor: P.border }}>
            <div className="px-5 py-4 border-b" style={{ borderColor: P.border }}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
                <div className="space-y-1.5">
                  <div className="h-4 w-32 rounded-lg animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
                  <div className="h-3 w-48 rounded-lg animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
                </div>
              </div>
            </div>
            <div className="px-5 py-4 space-y-3">
              <div className="h-24 rounded-xl animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
              <div className="h-24 rounded-xl animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
            </div>
          </div>
        </div>
      )}

      {/* ── Main content + Sidebar ── */}
      {allProfiles.length > 0 && !profilesLoading && (
        <div className="flex flex-col lg:flex-row gap-5">
          {/* Main column */}
          <div className="flex-1 min-w-0 space-y-5">
            {/* ── Active Location Hero Card ── */}
            <div className="rounded-2xl border overflow-hidden relative" style={{ background: P.bg, borderColor: P.border }}>
              {isRecalculating && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 rounded-2xl" style={{ background: "color-mix(in srgb, var(--color-card) 85%, transparent)", backdropFilter: "blur(2px)" }}>
                  <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "var(--color-build)", borderTopColor: "transparent" }} />
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Recalculating...</p>
                </div>
              )}

              {/* Header row */}
              <div className="px-5 py-4 border-b" style={{ borderColor: P.border }}>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${meta.color} 10%, transparent)` }}>
                      <i className="ri-map-pin-2-line text-lg" style={{ color: meta.color }} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-extrabold" style={{ color: P.ink }}>{displayActiveProfile?.name ?? activeProfile?.name}</p>
                        {activeProfile?.isHome && (
                          <span className="text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap flex items-center gap-1" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)" }}>
                            <i className="ri-home-4-fill text-[8px]" />Home
                          </span>
                        )}
                        <span className="text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: `color-mix(in srgb, ${meta.color} 12%, transparent)`, color: meta.color }}>
                          Active
                        </span>
                      </div>
                      <p className="text-[11px]" style={{ color: P.inkMuted }}>{displayActiveProfile?.locationName ?? activeProfile?.locationName}</p>
                      {/* Country + regulation + shore power row */}
                      {(displayActiveProfile?.country || activeProfile?.country) && (
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1">
                          <span className="text-[10px] font-semibold" style={{ color: P.inkFaint }}>
                            {displayActiveProfile?.country ?? activeProfile?.country}
                          </span>
                          {activeRegulation && (
                            <>
                              <span className="text-[10px]" style={{ color: P.inkFaint }}>·</span>
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: "var(--color-surface-muted)", color: P.inkMuted }}>
                                {activeRegulation}
                              </span>
                            </>
                          )}
                          {activeShorePower && (
                            <>
                              <span className="text-[10px]" style={{ color: P.inkFaint }}>·</span>
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: "var(--color-surface-muted)", color: P.inkMuted }}>
                                {activeShorePower.voltage}V / {activeShorePower.inlet}
                              </span>
                            </>
                          )}
                        </div>
                      )}
                      {/* Key metrics */}
                      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5">
                        {activeProfile?.avgSunHours != null && (
                          <span className="flex items-center gap-1 text-[10px] font-semibold" style={{ color: P.warn }}>
                            <i className="ri-sun-line text-[9px]" />{activeProfile.avgSunHours}h/day
                          </span>
                        )}
                        {activeProfile?.selectedSeasons.length > 0 && (
                          <span className="text-[10px]" style={{ color: P.inkFaint }}>{activeProfile.selectedSeasons.join(" · ")}</span>
                        )}
                        {homeProfile && homeProfile.id === activeProfile?.id && (
                          <span className="text-[9px] font-semibold flex items-center gap-1" style={{ color: "var(--color-success)" }}>
                            <i className="ri-home-4-fill text-[8px]" />Your base location
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {/* Edit button removed — use AI Location helper in header */}
                </div>
              </div>

              {/* ── Inline Edit Form ── */}
              {isEditingActive && (
                <InlineEditForm
                  isAdd={false}
                  editLoc={editLoc}
                  editName={editName}
                  editSeasons={editSeasons}
                  editSeasonalAutonomy={editSeasonalAutonomy}
                  editSeasonalShade={editSeasonalShade}
                  editHome={editHome}
                  editSaving={editSaving}
                  canSave={canSave}
                  nameSuggestions={nameSuggestions}
                  allProfiles={allProfiles}
                  locationProfile={locationProfile}
                  metaColor={meta.color}
                  onNameChange={handleNameChange}
                  onNameTouched={handleNameTouched}
                  onLocSelect={handleLocSelect}
                  onLocClear={handleLocClear}
                  onSeasonToggle={handleSeasonToggle}
                  onAutonomyChange={handleAutonomyChange}
                  onShadeChange={handleShadeChange}
                  onHomeToggle={handleHomeToggle}
                  onCancel={cancelEdit}
                  onSave={saveHandler}
                />
              )}

              {/* Card body spacer */}
              {!isEditingActive && <div className="px-5 py-2" />}
            </div>

            {displayActiveProfile && displayActiveProfile.lat && displayActiveProfile.lon && (
              <LocationEraChart
                profile={displayActiveProfile}
                onLoadingChange={setEra5Loading}
                onWorstMonthData={setEra5WorstMonth}
              />
            )}
            {displayActiveProfile && (
              <SeasonalPerformance
                system={system}
                locationProfile={displayActiveProfile}
                dailyWh={dailyWh}
                onLoadingChange={setSeasonalLoading}
                isRecalculating={isRecalculating}
                loadProfile={loadProfile}
                seasonalDemandMap={seasonalDemandMap}
                seasonDurations={displayActiveProfile?.seasonDurations ?? null}
              />
            )}
          </div>

          {/* Sidebar */}
          <div className="w-full lg:w-72 lg:flex-shrink-0 space-y-3">
            {/* Sidebar heading */}
            <div className="flex items-center justify-between px-1">
              <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: P.inkFaint }}>Your Locations</p>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `color-mix(in srgb, ${meta.color} 10%, transparent)`, color: meta.color }}>
                {allProfiles.length}
              </span>
            </div>

            {/* Location cards */}
            <div className="space-y-2">
              {activeProfile && (
                <CompactLocationCard
                  profile={activeProfile}
                  isActive={true}
                  isHome={activeProfile.isHome === true}
                  era5Data={profileEra5Data.get(activeProfile.id) ?? null}
                  isLoadingEra5={!profileEra5Data.has(activeProfile.id) && sidebarEra5Loading && !!(activeProfile.lat && activeProfile.lon)}
                  seasonalPsh={profileSeasonalPsh.get(activeProfile.id) ?? null}
                  metaColor={meta.color}
                  onSetActive={handleSetActive}
                  onDelete={() => handleDeleteClick(activeProfile.id)}
                  confirmDelete={false}
                  setConfirmDelete={() => handleDeleteClick(activeProfile.id)}
                  palette={P}
                />
              )}
              {inactiveProfiles.map((profile) => (
                <CompactLocationCard
                  key={profile.id}
                  profile={profile}
                  isActive={false}
                  isHome={profile.isHome === true}
                  era5Data={profileEra5Data.get(profile.id) ?? null}
                  isLoadingEra5={!profileEra5Data.has(profile.id) && sidebarEra5Loading && !!(profile.lat && profile.lon)}
                  seasonalPsh={profileSeasonalPsh.get(profile.id) ?? null}
                  metaColor={meta.color}
                  onSetActive={handleSetActive}
                  onDelete={() => handleDeleteClick(profile.id)}
                  confirmDelete={false}
                  setConfirmDelete={() => handleDeleteClick(profile.id)}
                  palette={P}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Ask Watt — Location-specific questions ── */}
      <div className="mt-5">
        <AskWattTabSection
          system={system}
          season={activeProfile?.selectedSeasons?.[0]}
          prompts={[
            { icon: "ri-sun-line", label: "Solar in this location?", question: "How much solar will my {name} produce at {name}'s current location in {season}?" },
            { icon: "ri-map-pin-line", label: "Best campsites nearby?", question: "What campsites near my {name}'s location are best for off-grid camping?" },
            { icon: "ri-cloud-line", label: "Sunniest season?", question: "When is the best time of year for solar at my {name}'s location?" },
            { icon: "ri-contrast-2-line", label: "Shade impact?", question: "How much does shade affect my {name}'s solar production and what shade risk should I be aware of?" },
          ]}
        />
      </div>
      {/* ── Location Copilot Modal ── */}
      {locationCopilotOpen && (
        <LocationCopilotModal
          system={system}
          locationProfile={locationProfile}
          locationProfiles={allProfiles}
          onSave={() => {
            setLocationCopilotOpen(false);
            onLocationChanged();
          }}
          onClose={() => setLocationCopilotOpen(false)}
        />
      )}
      </RigTabShell>

      <PageHelpDrawer open={helpOpen} onClose={() => setHelpOpen(false)} content={helpContent} />
    </>
  );
}