import { useState, useEffect, useCallback, useMemo } from "react";
import UnifiedLocationPicker, { type LocationResult } from "@/components/feature/UnifiedLocationPicker";
import Portal from "@/components/base/Portal";
import {
  getSuggestedPaletteForLocation,
  shouldPromptThemeChange,
} from "@/components/feature/RegionalThemeConsentBanner";
import { PALETTES, applyPaletteWithTransition } from "@/lib/palette";
import type { LocationProfile } from "@/lib/systemData";

interface TripLocationPreviewProps {
  activeLocation: LocationProfile | null;
  locationProfiles: LocationProfile[];
  previewLocation: LocationResult | null;
  isPreviewing: boolean;
  onPreviewLocation: (loc: LocationResult) => void;
  onSetActiveLocation: (loc: LocationResult) => Promise<void> | void;
  onResetToActive: () => void;
  accentColor?: string;
  /** While the persist is in-flight, disable & show spinner on the confirm button */
  isSavingActive?: boolean;
}

export default function TripLocationPreview({
  activeLocation,
  locationProfiles,
  previewLocation,
  isPreviewing,
  onPreviewLocation,
  onSetActiveLocation,
  onResetToActive,
  accentColor = "#f97316",
  isSavingActive = false,
}: TripLocationPreviewProps) {
  const [showExisting, setShowExisting] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [activeSection, setActiveSection] = useState<"existing" | "search" | null>(null);
  const [confirmingAction, setConfirmingAction] = useState<LocationResult | null>(null);
  const [confirmMessage, setConfirmMessage] = useState("");
  const [savedFilter, setSavedFilter] = useState("");
  const [themeSuggestion, setThemeSuggestion] = useState<{
    paletteId: string;
    regionLabel: string;
    paletteName: string;
    currentPaletteName: string;
    currentPaletteId: string;
    primaryColor: string;
  } | null>(null);
  const [switchTheme, setSwitchTheme] = useState(true);

  const hasExistingLocations = locationProfiles.length > 0;

  const filteredLocations = useMemo(() => {
    if (!savedFilter.trim()) return locationProfiles;
    const q = savedFilter.toLowerCase();
    return locationProfiles.filter(
      (p) =>
        p.locationName?.toLowerCase().includes(q) ||
        p.country?.toLowerCase().includes(q) ||
        p.state?.toLowerCase().includes(q),
    );
  }, [locationProfiles, savedFilter]);

  // When preview is active, show the preview banner
  useEffect(() => {
    if (isPreviewing && previewLocation) {
      setActiveSection(null);
    }
  }, [isPreviewing, previewLocation]);

  const handlePreview = useCallback((loc: LocationResult) => {
    onPreviewLocation(loc);
  }, [onPreviewLocation]);

  const resolvePaletteName = (id: string): string => {
    const p = PALETTES.find((pal) => pal.id === id);
    return p?.name ?? id;
  };

  const handleSetActive = useCallback((loc: LocationResult) => {
    // Detect if theme would change
    const suggestion = getSuggestedPaletteForLocation(loc.country, loc.name, loc.state);
    const currentId = localStorage.getItem("offgrid-palette") ?? "earthy";
    const currentName = resolvePaletteName(currentId);

    let themeInfo: typeof themeSuggestion = null;
    if (suggestion && shouldPromptThemeChange(suggestion.paletteId)) {
      const suggestedPalette = PALETTES.find((p) => p.id === suggestion.paletteId);
      themeInfo = {
        paletteId: suggestion.paletteId,
        regionLabel: suggestion.regionLabel,
        paletteName: suggestedPalette?.name ?? suggestion.paletteId,
        currentPaletteName: currentName,
        currentPaletteId: currentId,
        primaryColor: suggestedPalette?.c1 ?? accentColor,
      };
      setSwitchTheme(true);
    }
    setThemeSuggestion(themeInfo);

    setConfirmingAction(loc);
    if (themeInfo) {
      setConfirmMessage(
        `Set "${loc.name}" as your active location. Your data will update.`,
      );
    } else {
      setConfirmMessage(`Set "${loc.name}" as your active location? Your theme and data will update.`);
    }
  }, [accentColor]);

  const handleConfirmSetActive = useCallback(async () => {
    if (!confirmingAction) return;
    // Apply theme switch if user opted in
    if (themeSuggestion && switchTheme) {
      applyPaletteWithTransition(themeSuggestion.paletteId);
    }
    // Close dialog immediately — the parent persist handler shows a toast on success/error
    const action = confirmingAction;
    setConfirmingAction(null);
    setConfirmMessage("");
    setThemeSuggestion(null);
    await onSetActiveLocation(action);
  }, [confirmingAction, onSetActiveLocation, themeSuggestion, switchTheme]);

  const handleCancelConfirm = useCallback(() => {
    setConfirmingAction(null);
    setConfirmMessage("");
    setThemeSuggestion(null);
  }, []);

  return (
    <div className="flex flex-col gap-3">
      {/* Active location display */}
      {activeLocation && !isPreviewing && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
          <i className="ri-map-pin-fill text-xs flex-shrink-0" style={{ color: accentColor }} />
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Active Location</p>
            <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>{activeLocation.locationName}</p>
          </div>
        </div>
      )}

      {/* Preview banner */}
      {isPreviewing && previewLocation && (
        <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg" style={{ background: `${accentColor}10`, border: `1px solid ${accentColor}30` }}>
          <i className="ri-eye-line text-xs flex-shrink-0" style={{ color: accentColor }} />
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: accentColor }}>Previewing</p>
            <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>{previewLocation.name}</p>
          </div>
          <button
            onClick={() => previewLocation && !isSavingActive && handleSetActive(previewLocation)}
            disabled={isSavingActive}
            className="text-[9px] font-bold px-2 py-1 rounded-md cursor-pointer whitespace-nowrap transition-opacity disabled:opacity-60 disabled:cursor-wait"
            style={{ background: `${accentColor}12`, color: accentColor }}
          >
            {isSavingActive
              ? <><i className="ri-loader-4-line mr-1 animate-spin" />Saving...</>
              : <><i className="ri-pushpin-line mr-1" />Set active</>}
          </button>
          <button
            onClick={onResetToActive}
            className="text-[9px] font-bold px-2 py-1 rounded-md cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-surface-alt)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
          >
            <i className="ri-arrow-go-back-line mr-1" />Reset
          </button>
        </div>
      )}

      {/* Section selector */}
      {!isPreviewing && (
        <div className="flex gap-1.5">
          <button
            onClick={() => { setActiveSection("search"); setShowExisting(false); setShowSearch(true); }}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
            style={{
              background: activeSection === "search" ? `${accentColor}12` : "var(--color-surface-subtle)",
              border: activeSection === "search" ? `2px solid ${accentColor}` : "1px solid var(--color-surface-border)",
              color: activeSection === "search" ? accentColor : "var(--color-ink-muted)",
            }}
          >
            <i className="ri-search-line text-xs" />
            Search location
          </button>
          {hasExistingLocations && (
            <button
              onClick={() => { setActiveSection("existing"); setShowExisting(true); setShowSearch(false); }}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
              style={{
                background: activeSection === "existing" ? `${accentColor}12` : "var(--color-surface-subtle)",
                border: activeSection === "existing" ? `2px solid ${accentColor}` : "1px solid var(--color-surface-border)",
                color: activeSection === "existing" ? accentColor : "var(--color-ink-muted)",
              }}
            >
              <i className="ri-folder-line text-xs" />
              Saved ({locationProfiles.length})
            </button>
          )}
        </div>
      )}

      {/* Existing locations list */}
      {showExisting && !isPreviewing && (
        <div className="flex flex-col gap-2">
          {/* Filter input for many saved locations */}
          {locationProfiles.length > 4 && (
            <div className="relative">
              <div className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center pointer-events-none">
                <i className="ri-search-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <input
                type="text"
                value={savedFilter}
                onChange={(e) => setSavedFilter(e.target.value)}
                placeholder="Filter saved locations..."
                className="w-full rounded-lg pl-8 pr-3 py-2 text-xs font-medium bg-surface-alt text-ink border border-surface-border focus:outline-none focus:border-surface-border"
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto">
            {filteredLocations.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-5 text-center">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-surface-alt">
                  <i className="ri-filter-off-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
                </div>
                <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                  {savedFilter.trim() ? "No locations match your filter" : "No saved locations yet"}
                </p>
                {savedFilter.trim() && (
                  <button
                    onClick={() => setSavedFilter("")}
                    className="text-[10px] font-bold cursor-pointer"
                    style={{ color: accentColor }}
                  >
                    Clear filter
                  </button>
                )}
              </div>
            ) : (
              filteredLocations.map((profile) => {
                const hasCoords = typeof profile.lat === "number" && typeof profile.lon === "number";
                return (
                  <div
                    key={profile.id}
                    className="flex items-center gap-2 p-2.5 rounded-lg transition-all"
                    style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}
                  >
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accentColor}10` }}>
                      <i className="ri-map-pin-line text-sm" style={{ color: accentColor }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{profile.locationName}</p>
                      <p className="text-[9px]" style={{ color: hasCoords ? "var(--color-ink-faint)" : "var(--color-warning)" }}>
                        {hasCoords
                          ? `${profile.lat!.toFixed(1)}°, ${profile.lon!.toFixed(1)}°`
                          : "Missing coordinates — re-search to fix"}
                      </p>
                    </div>
                    <div className="flex gap-1 flex-shrink-0">
                      {hasCoords ? (
                        <button
                          onClick={() => handlePreview({ name: profile.locationName, lat: profile.lat!, lon: profile.lon!, country: profile.country })}
                          className="flex items-center gap-1 px-2 py-1 rounded-md text-[9px] font-bold cursor-pointer whitespace-nowrap"
                          style={{ background: `${accentColor}12`, color: accentColor }}
                        >
                          <i className="ri-eye-line text-[9px]" />Preview
                        </button>
                      ) : (
                        <span
                          className="flex items-center gap-1 px-2 py-1 rounded-md text-[9px] font-bold"
                          style={{ background: "var(--color-surface-alt)", color: "var(--color-ink-faint)" }}
                          title="This saved location has no coordinates. Search for it again to fix."
                        >
                          <i className="ri-error-warning-line text-[9px]" />No coords
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Search */}
      {showSearch && !isPreviewing && (
        <div className="flex flex-col gap-2">
          {!hasExistingLocations && (
            <p className="text-[10px] text-center" style={{ color: "var(--color-ink-faint)" }}>
              Search for your destination to see if your rig can handle it
            </p>
          )}
          <UnifiedLocationPicker
            mode="inline"
            value={null}
            onSelect={(loc) => {
              handlePreview(loc);
              setShowSearch(false);
              setActiveSection(null);
            }}
            placeholder="Search any location in the world..."
            accentColor={accentColor}
            showTypeLabels
            showGPS
          />
        </div>
      )}

      {/* Confirmation dialog for Set Active — Portal ensures viewport visibility */}
      {confirmingAction && (
        <Portal>
          <div className="fixed inset-0 z-[300] flex items-center justify-center" style={{ background: "rgba(0,0,0,0.4)" }}>
            <div className="rounded-2xl p-5 mx-4 max-w-sm w-full" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
              <div className="flex items-center gap-2.5 mb-3">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${accentColor}12` }}>
                  <i className="ri-pushpin-line text-lg" style={{ color: accentColor }} />
                </div>
                <div>
                  <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Change active location?</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{confirmMessage}</p>
                </div>
              </div>

              {/* Theme switch section — shown when new location has a different theme */}
              {themeSuggestion && (
                <div
                  className="mb-4 rounded-xl border overflow-hidden"
                  style={{
                    background: `linear-gradient(135deg, ${themeSuggestion.primaryColor}10 0%, ${themeSuggestion.primaryColor}05 100%)`,
                    borderColor: `${themeSuggestion.primaryColor}30`,
                  }}
                >
                  <div className="px-3.5 pt-3 pb-2">
                    <div className="flex items-center gap-2 mb-2">
                      <div
                        className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                        style={{ background: `${themeSuggestion.primaryColor}15` }}
                      >
                        <i className="ri-palette-line text-sm" style={{ color: themeSuggestion.primaryColor }} />
                      </div>
                      <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                        Matching theme for {themeSuggestion.regionLabel}
                      </p>
                    </div>

                    {/* Current vs Suggested swatches */}
                    <div className="flex items-center gap-2 mb-2">
                      <div className="flex-1 rounded-lg overflow-hidden border" style={{ borderColor: "var(--color-surface-border)" }}>
                        <div className="h-4 flex">
                          {(() => {
                            const cur = PALETTES.find((p) => p.id === themeSuggestion.currentPaletteId);
                            return (cur ? [cur.c1, cur.c2, cur.c3, cur.c5, cur.c6] : ["#ccc"]).map((c, i) => (
                              <div key={i} className="flex-1" style={{ background: c }} />
                            ));
                          })()}
                        </div>
                        <div className="px-2 py-1">
                          <p className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Current</p>
                          <p className="text-[10px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>{themeSuggestion.currentPaletteName}</p>
                        </div>
                      </div>

                      <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: `${themeSuggestion.primaryColor}10` }}>
                        <i className="ri-arrow-right-line text-xs" style={{ color: themeSuggestion.primaryColor }} />
                      </div>

                      <div className="flex-1 rounded-lg overflow-hidden border" style={{ borderColor: `${themeSuggestion.primaryColor}30` }}>
                        <div className="h-4 flex">
                          {(() => {
                            const sug = PALETTES.find((p) => p.id === themeSuggestion.paletteId);
                            return (sug ? [sug.c1, sug.c2, sug.c3, sug.c5, sug.c6] : ["#ccc"]).map((c, i) => (
                              <div key={i} className="flex-1" style={{ background: c }} />
                            ));
                          })()}
                        </div>
                        <div className="px-2 py-1" style={{ background: `${themeSuggestion.primaryColor}08` }}>
                          <p className="text-[9px] font-bold" style={{ color: themeSuggestion.primaryColor }}>Suggested</p>
                          <p className="text-[10px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>{themeSuggestion.paletteName}</p>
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
                          style={{ background: switchTheme ? themeSuggestion.primaryColor : "var(--color-surface-border)" }}
                        />
                        <div
                          className="absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform"
                          style={{ transform: switchTheme ? "translateX(16px)" : "translateX(0)" }}
                        />
                      </div>
                      <span className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>
                        Switch to {themeSuggestion.paletteName} theme
                      </span>
                    </label>
                  </div>
                </div>
              )}

              <div className="flex gap-2">
                <button
                  onClick={handleCancelConfirm}
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmSetActive}
                  disabled={isSavingActive}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-60 disabled:cursor-wait"
                  style={{ background: accentColor, color: "#fff" }}
                >
                  {isSavingActive
                    ? <><i className="ri-loader-4-line animate-spin" />Saving...</>
                    : "Yes, change it"}
                </button>
              </div>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}