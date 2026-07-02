/**
 * GeoLocator — Location search with unified card model
 */

import { useState } from "react";
import { getThemeForCountry, getSavedLocaleOverride, saveLocaleOverride } from "@/lib/themeLocale";
import { PALETTES, applyPalette, savePalette } from "@/lib/palette";
import UnifiedLocationPicker from "@/components/feature/UnifiedLocationPicker";
import type { LocationResult as UnifiedLocationResult } from "@/components/feature/UnifiedLocationPicker";

interface LocationResult {
  name: string;
  lat: number;
  lon: number;
  multiplier: number;
  country?: string;
}

function getMultiplierFromLat(lat: number): number {
  const absLat = Math.abs(lat);
  if (absLat < 10) return 1.05;
  if (absLat < 20) return 1.0;
  if (absLat < 30) return 0.95;
  if (absLat < 40) return 0.88;
  if (absLat < 50) return 0.78;
  if (absLat < 60) return 0.65;
  return 0.5;
}

interface Props {
  onLocation: (result: LocationResult) => void;
  color: string;
  currentLocation: LocationResult | null;
}

export default function GeoLocator({ onLocation, color, currentLocation }: Props) {
  const [themeSuggestion, setThemeSuggestion] = useState<{
    label: string;
    paletteId: string;
    themeId: string;
    regionLabel: string;
  } | null>(null);

  function checkThemeSuggestion(countryCode?: string) {
    if (!countryCode) return;
    const override = getSavedLocaleOverride();
    const savedRegion = override?.regionCode;
    const newCountry = countryCode.toUpperCase();
    // Only block if it’s a manual override AND the country matches what they already set
    // If they move to a NEW country, always suggest even if they have an override
    const isManualSameCountry = override?.source === "user-override" && savedRegion === newCountry;
    if (isManualSameCountry) return;
    const suggestion = getThemeForCountry(countryCode);
    if (!suggestion) return;
    const pal = PALETTES.find((p) => p.id === suggestion.paletteId);
    if (!pal) return;
    setThemeSuggestion({
      label: pal.name,
      paletteId: suggestion.paletteId,
      themeId: suggestion.themeId,
      regionLabel: suggestion.regionLabel,
    });
  }

  function applyThemeSuggestion() {
    if (!themeSuggestion) return;
    const pal = PALETTES.find((p) => p.id === themeSuggestion.paletteId) ?? PALETTES[0];
    savePalette(themeSuggestion.paletteId);
    applyPalette(pal);
    localStorage.setItem("offgrid-theme-concept", themeSuggestion.themeId);
    saveLocaleOverride({
      paletteId: themeSuggestion.paletteId,
      themeId: themeSuggestion.themeId,
      regionLabel: themeSuggestion.regionLabel,
      regionCode: themeSuggestion.regionLabel,
    });
    setThemeSuggestion(null);
  }

  const handleSelect = (result: UnifiedLocationResult) => {
    const multiplier = getMultiplierFromLat(result.lat);
    onLocation({ name: result.name, lat: result.lat, lon: result.lon, multiplier, country: result.country });
    checkThemeSuggestion(result.country);
  };

  const handleClear = () => {
    onLocation({ name: "", lat: 0, lon: 0, multiplier: 1 });
    setThemeSuggestion(null);
  };

  const sunAdjustment = currentLocation
    ? `${Math.round((currentLocation.multiplier - 1) * 100) >= 0 ? "+" : ""}${Math.round((currentLocation.multiplier - 1) * 100)}%`
    : null;

  return (
    <div className="w-full space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <div
          className="w-6 h-6 flex items-center justify-center rounded-lg"
          style={{ backgroundColor: `${color}20` }}
        >
          <i className="ri-map-pin-line text-sm" style={{ color }} />
        </div>
        <div>
          <h3 className="text-base font-bold" style={{ color: "var(--color-ink)" }}>
            Your Location
          </h3>
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            Updates sun hours based on your latitude
          </p>
        </div>
      </div>

      {/* Selected result card */}
      {currentLocation && currentLocation.name && (
        <div
          className="group relative flex flex-col rounded-2xl border-2 overflow-hidden transition-all"
          style={{
            background: "var(--color-card)",
            borderColor: `${color}40`,
          }}
        >
          <div className="relative w-full h-[140px] overflow-hidden flex-shrink-0">
            <img
              src="https://readdy.ai/api/search-image?query=An%20aerial%20view%20of%20a%20vast%20green%20landscape%20with%20rolling%20hills%20and%20a%20winding%20dirt%20road%20through%20farmland%2C%20warm%20natural%20earth%20tones%2C%20adventure%20travel%20feeling%2C%20clean%20simple%20sky%20background%2C%20professional%20drone%20photography%2C%20warm%20green%20and%20brown%20palette%2C%20sophisticated%20color%20palette%2C%20no%20people%2C%20editorial%20style&width=600&height=340&seq=location-generic-01&orientation=landscape"
              alt={currentLocation.name}
              className="w-full h-full object-cover object-top"
              loading="lazy"
            />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to top, ${color}cc 0%, transparent 55%)`,
              }}
            />
            <div className="absolute top-3 left-3 z-20 flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20">
              <div className="w-5 h-5 flex items-center justify-center rounded-full bg-white/20">
                <i className="ri-map-pin-fill text-white text-xs" />
              </div>
              {sunAdjustment && (
                <span className="text-[10px] font-semibold text-white/90 whitespace-nowrap">
                  {sunAdjustment} sun hours
                </span>
              )}
            </div>
            <div className="absolute bottom-3 left-4 right-4 z-20">
              <p className="text-sm font-bold text-white leading-snug truncate">
                {currentLocation.name}
              </p>
              <p className="text-[10px] text-white/70 mt-0.5">
                {currentLocation.lat.toFixed(2)}°, {currentLocation.lon.toFixed(2)}°
              </p>
            </div>
          </div>
          <div className="flex flex-col flex-1 p-4 gap-2.5">
            <div className="flex items-start gap-2">
              <i
                className="ri-information-line text-xs mt-0.5 flex-shrink-0"
                style={{ color: "var(--color-ink-faint)" }}
              />
              <div>
                <p
                  className="text-[11px] font-bold uppercase tracking-wider mb-0.5"
                  style={{ color: "var(--color-ink)" }}
                >
                  Why we ask
                </p>
                <p
                  className="text-[11px] leading-relaxed"
                  style={{ color: "var(--color-ink-muted)" }}
                >
                  Sun hours at your latitude determine how much panel wattage you need. This is the single most important input.
                </p>
              </div>
            </div>
            <div
              className="flex items-center justify-between pt-2.5 border-t"
              style={{ borderColor: "var(--color-border-light)" }}
            >
              <span
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: "var(--color-ink-faint)" }}
              >
                Confirm location
              </span>
              <button
                onClick={handleClear}
                className="flex items-center gap-1.5 text-[11px] font-semibold transition-colors cursor-pointer"
                style={{ color: "var(--color-danger)" }}
              >
                <i className="ri-close-line" />
                Clear
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unified Location Picker */}
      <UnifiedLocationPicker
        mode="full"
        value={currentLocation && currentLocation.name ? { name: currentLocation.name, lat: currentLocation.lat, lon: currentLocation.lon, country: currentLocation.country } : null}
        onSelect={handleSelect}
        onClear={handleClear}
        placeholder="City, state, country or postcode..."
        accentColor={color}
        showTypeLabels={true}
        showGPS={true}
      />

      {/* Theme suggestion banner */}
      {themeSuggestion && (
        <div
          className="flex items-start gap-3 rounded-xl p-3 border"
          style={{
            background: "rgba(196,146,42,0.08)",
            borderColor: "rgba(196,146,42,0.25)",
          }}
        >
          <i className="ri-palette-line text-sm flex-shrink-0 mt-0.5" style={{ color: "#c4922a" }} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
              Switch to <span style={{ color: "#c4922a" }}>{themeSuggestion.label}</span>?
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              Matches your {themeSuggestion.regionLabel} location
            </p>
            <a href="/profile#appearance-card" className="text-[10px] underline cursor-pointer" style={{ color: "#c4922a" }}>
              Manage themes in Profile →
            </a>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={applyThemeSuggestion}
              className="text-[10px] font-bold px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap text-white"
              style={{ background: "#c4922a" }}
            >
              Apply
            </button>
            <button
              onClick={() => setThemeSuggestion(null)}
              className="text-[10px] cursor-pointer px-1"
              style={{ color: "var(--color-ink-faint)" }}
            >
              <i className="ri-close-line" />
            </button>
          </div>
        </div>
      )}

      <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
        Location is used only to adjust sun hour estimates based on latitude. No data is stored or transmitted.
      </p>


    </div>
  );
}