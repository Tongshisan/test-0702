/**
 * RegionalThemeConsentBanner
 *
 * Shared consent prompt for regional theme suggestions.
 * Used across three flows:
 *   - Create location (toggle ON = set active)
 *   - Edit location (country changes → different palette)
 *   - Set Active location in Rig Hub
 *
 * Never auto-applies the theme. Always requires explicit user consent.
 * Remembers "don't ask again" per palette ID.
 */

import { useState, useCallback } from "react";
import { PALETTES, applyPalette, loadSavedPaletteId, resolvePaletteById, savePalette } from "@/lib/palette";
import { saveLocaleOverride, getThemeForSubRegion, getThemeForCountry } from "@/lib/themeLocale";
import { THEME_PALETTE_VARIANTS } from "@/lib/themePalettes";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useToast } from "@/contexts/ToastContext";

// ── Helpers ───────────────────────────────────────────────────────────────────

// Map full state names (from Nominatim / location picker) to state codes
const AU_STATE_NAME_TO_CODE: Record<string, string> = {
  "victoria": "VIC",
  "new south wales": "NSW",
  "queensland": "QLD",
  "western australia": "WA",
  "south australia": "SA",
  "tasmania": "TAS",
  "northern territory": "NT",
  "australian capital territory": "ACT",
  "a.c.t.": "ACT",
  "act": "ACT",
  "nsw": "NSW",
  "vic": "VIC",
  "qld": "QLD",
  "wa": "WA",
  "sa": "SA",
  "tas": "TAS",
  "nt": "NT",
};

/** Extract state code from a location name like "Highett, Victoria, Australia" */
function extractStateCodeFromLocationName(locationName: string): string | null {
  const parts = locationName.split(",").map((p) => p.trim().toLowerCase());
  for (const part of parts) {
    const code = AU_STATE_NAME_TO_CODE[part];
    if (code) return code;
  }
  return null;
}

export function getSuggestedPaletteForLocation(
  countryCode: string | null | undefined,
  locationName?: string | null | undefined,
  state?: string | null | undefined,
): {
  paletteId: string;
  regionLabel: string;
} | null {
  if (!countryCode) return null;
  const cc = countryCode.toUpperCase();

  // Try sub-region first if we have state info
  const stateCode = state
    ? AU_STATE_NAME_TO_CODE[state.toLowerCase()] ?? state.toUpperCase()
    : locationName
      ? extractStateCodeFromLocationName(locationName)
      : null;

  if (stateCode) {
    const subRegion = getThemeForSubRegion(stateCode, cc);
    if (subRegion) {
      return {
        paletteId: subRegion.paletteId,
        regionLabel: subRegion.regionLabel,
      };
    }
  }

  // Fall back to country-level theme
  const countryTheme = getThemeForCountry(cc);
  if (countryTheme) {
    return {
      paletteId: countryTheme.paletteId,
      regionLabel: countryTheme.regionLabel,
    };
  }

  // Final fallback: legacy hardcoded map
  const map: Record<string, { paletteId: string; regionLabel: string }> = {
    ZA: { paletteId: "highveld",            regionLabel: "South Africa" },
    AU: { paletteId: "coastal-nsw",         regionLabel: "Australia" },
    NZ: { paletteId: "aotearoa",            regionLabel: "New Zealand" },
    GB: { paletteId: "uk-moorland",         regionLabel: "United Kingdom" },
    IE: { paletteId: "uk-moorland",         regionLabel: "Ireland" },
    US: { paletteId: "great-plains",        regionLabel: "United States" },
    CA: { paletteId: "ontario-quebec",      regionLabel: "Canada" },
    DE: { paletteId: "nordic",              regionLabel: "Germany" },
    FR: { paletteId: "nordic",              regionLabel: "France" },
    SE: { paletteId: "nordic",              regionLabel: "Sweden" },
    NO: { paletteId: "nordic",              regionLabel: "Norway" },
    ES: { paletteId: "mediterranean",       regionLabel: "Spain" },
    IT: { paletteId: "mediterranean",       regionLabel: "Italy" },
    GR: { paletteId: "mediterranean",       regionLabel: "Greece" },
    PT: { paletteId: "mediterranean",       regionLabel: "Portugal" },
    IN: { paletteId: "indian-subcontinent", regionLabel: "India" },
    TH: { paletteId: "tropical-monsoon",    regionLabel: "Thailand" },
    ID: { paletteId: "tropical-monsoon",    regionLabel: "Indonesia" },
    PH: { paletteId: "tropical-monsoon",    regionLabel: "Philippines" },
    MY: { paletteId: "tropical-monsoon",    regionLabel: "Malaysia" },
    VN: { paletteId: "tropical-monsoon",    regionLabel: "Vietnam" },
    KE: { paletteId: "savanna",             regionLabel: "Kenya" },
    TZ: { paletteId: "savanna",             regionLabel: "Tanzania" },
    BR: { paletteId: "andes-amazon",        regionLabel: "Brazil" },
    AR: { paletteId: "andes-amazon",        regionLabel: "Argentina" },
    MX: { paletteId: "andes-amazon",        regionLabel: "Mexico" },
  };

  return map[cc] ?? null;
}

/** @deprecated Use getSuggestedPaletteForLocation instead */
export function getSuggestedPaletteForCountry(countryCode: string | null | undefined): {
  paletteId: string;
  regionLabel: string;
} | null {
  return getSuggestedPaletteForLocation(countryCode);
}

/**
 * Check whether a suggested palette is visually different from the current one.
 * Returns true if we should show the consent prompt.
 */
export function shouldPromptThemeChange(suggestedPaletteId: string): boolean {
  const currentId = loadSavedPaletteId();
  if (currentId === suggestedPaletteId) return false;

  // Check if primary colors are identical (variant of same family)
  const currentPalette = resolvePaletteById(currentId);
  const suggestedPalette = resolvePaletteById(suggestedPaletteId) ?? (() => {
    for (const variants of Object.values(THEME_PALETTE_VARIANTS)) {
      const found = variants.find((v) => v.id === suggestedPaletteId);
      if (found) return found.palette;
    }
    return null;
  })();

  if (!currentPalette || !suggestedPalette) return false;

  const sameColor = currentPalette.c1.toLowerCase() === suggestedPalette.c1.toLowerCase();
  if (sameColor) return false;

  // TTL-based dismissal check — 30-day cooldown before re-prompting
  const dismissKey = `offgrid_theme_prompt_dismissed_${suggestedPaletteId}`;
  const dismissedAt = localStorage.getItem(dismissKey);
  const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
  if (dismissedAt && (Date.now() - parseInt(dismissedAt, 10)) < THIRTY_DAYS_MS) return false;

  return true;
}

// ── Props ─────────────────────────────────────────────────────────────────────

export interface RegionalThemeConsentBannerProps {
  /** The palette ID to suggest switching to */
  suggestedPaletteId: string;
  /** Human-readable region name (e.g. "Western Australia", "New South Wales") */
  regionLabel: string;
  /** Called when user confirms theme switch */
  onSwitch?: () => void;
  /** Called when user declines or dismisses */
  onKeep?: () => void;
  /** If true, shows a compact inline chip rather than the full card */
  compact?: boolean;
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function RegionalThemeConsentBanner({
  suggestedPaletteId,
  regionLabel,
  onSwitch,
  onKeep,
  compact = false,
}: RegionalThemeConsentBannerProps) {
  const [transitioning, setTransitioning] = useState(false);
  const [switched, setSwitched] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const { showToast } = useToast();

  // Resolve palette objects
  const suggestedPalette = (() => {
    const base = PALETTES.find((p) => p.id === suggestedPaletteId);
    if (base) return base;
    for (const variants of Object.values(THEME_PALETTE_VARIANTS)) {
      const found = variants.find((v) => v.id === suggestedPaletteId);
      if (found) return found.palette;
    }
    return null;
  })();

  const currentPaletteId = loadSavedPaletteId();
  const currentPalette = resolvePaletteById(currentPaletteId);

  const handleSwitch = useCallback(() => {
    if (!suggestedPalette || transitioning) return;
    setTransitioning(true);

    const doApply = () => {
      savePalette(suggestedPaletteId);
      applyPalette(suggestedPalette);
      window.dispatchEvent(new StorageEvent("storage", {
        key: "offgrid-palette",
        newValue: suggestedPaletteId,
        storageArea: localStorage,
      }));
      saveLocaleOverride({
        paletteId: suggestedPaletteId,
        themeId: suggestedPaletteId,
        regionLabel,
        regionCode: regionLabel,
      });
      setSwitched(true);
      setTransitioning(false);
      // Show confirmation toast after theme switch
      showToast(
        `${suggestedPalette.name} theme applied — looking great for ${regionLabel}!`,
        "success",
        "Your palette has been updated to match this region."
      );
      onSwitch?.();
    };

    if (prefersReducedMotion) {
      doApply();
      return;
    }

    // Cinematic wipe
    const wiper = document.createElement("div");
    wiper.style.cssText = [
      "position: fixed",
      "inset: 0",
      "z-index: 9999",
      "pointer-events: none",
      `background: linear-gradient(90deg, ${suggestedPalette.c1} 0%, ${suggestedPalette.c2} 40%, ${suggestedPalette.c3} 70%, ${suggestedPalette.c5} 100%)`,
      "opacity: 0",
      "transition: opacity 0.35s ease",
    ].join("; ");
    document.body.appendChild(wiper);

    requestAnimationFrame(() => {
      wiper.style.opacity = "0.8";
      setTimeout(() => {
        doApply();
        wiper.style.transition = "opacity 0.55s ease";
        wiper.style.opacity = "0";
        setTimeout(() => document.body.removeChild(wiper), 650);
      }, 400);
    });
  }, [suggestedPalette, suggestedPaletteId, regionLabel, transitioning, prefersReducedMotion, onSwitch]);

  const handleKeep = useCallback(() => {
    // Store timestamp for 30-day TTL — will re-prompt after a month (e.g. user starts new rig)
    localStorage.setItem(`offgrid_theme_prompt_dismissed_${suggestedPaletteId}`, String(Date.now()));
    onKeep?.();
  }, [suggestedPaletteId, onKeep]);

  if (!suggestedPalette) return null;

  // ── Confirmation state ────────────────────────────────────────────────────
  if (switched) {
    return (
      <div
        className="rounded-xl px-4 py-3 flex items-center gap-2.5"
        style={{
          background: `${suggestedPalette.c1}12`,
          border: `1px solid ${suggestedPalette.c1}30`,
        }}
      >
        <div
          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: `${suggestedPalette.c1}18` }}
        >
          <i className="ri-check-line text-sm" style={{ color: suggestedPalette.c1 }} />
        </div>
        <p className="text-xs font-semibold flex-1" style={{ color: suggestedPalette.c1 }}>
          {suggestedPalette.name} theme applied for {regionLabel}
        </p>
      </div>
    );
  }

  // ── Compact chip (used in tighter layouts) ────────────────────────────────
  if (compact) {
    return (
      <div
        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border"
        style={{
          background: `${suggestedPalette.c1}0a`,
          borderColor: `${suggestedPalette.c1}25`,
        }}
      >
        <i className="ri-palette-line text-xs flex-shrink-0" style={{ color: suggestedPalette.c1 }} />
        <p className="text-xs flex-1" style={{ color: "var(--color-ink)" }}>
          Switch to <strong style={{ color: suggestedPalette.c1 }}>{suggestedPalette.name}</strong> for {regionLabel}?
        </p>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            onClick={handleSwitch}
            disabled={transitioning}
            className="text-[10px] font-bold px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap text-white disabled:opacity-60"
            style={{ background: suggestedPalette.c1 }}
          >
            {transitioning ? "…" : "Switch"}
          </button>
          <button
            onClick={handleKeep}
            className="text-[10px] cursor-pointer px-1"
            style={{ color: "var(--color-ink-faint)" }}
          >
            ✕
          </button>
        </div>
      </div>
    );
  }

  // ── Full card ─────────────────────────────────────────────────────────────
  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{
        background: `linear-gradient(135deg, ${suggestedPalette.c5}18 0%, ${suggestedPalette.c1}0a 100%)`,
        borderColor: `${suggestedPalette.c1}30`,
      }}
    >
      {/* Header */}
      <div className="px-4 pt-4 pb-3">
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: `${suggestedPalette.c1}15` }}
          >
            <i className="ri-palette-line text-base" style={{ color: suggestedPalette.c1 }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
              Matching theme for {regionLabel}
            </p>
            <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              We have a <strong style={{ color: suggestedPalette.c1 }}>{suggestedPalette.name}</strong> theme that matches this region&apos;s landscape. Switch now or keep your current look.
            </p>
          </div>
        </div>
      </div>

      {/* Side-by-side swatch preview */}
      <div className="px-4 pb-3 grid grid-cols-2 gap-3">
        {/* Current */}
        <div className="rounded-xl overflow-hidden border" style={{ borderColor: "var(--color-surface-border)" }}>
          <div className="h-7 flex">
            {currentPalette
              ? [currentPalette.c1, currentPalette.c2, currentPalette.c3, currentPalette.c5, currentPalette.c6].map((c, i) => (
                  <div key={i} className="flex-1" style={{ background: c }} />
                ))
              : <div className="flex-1 bg-gray-200" />
            }
          </div>
          <div className="px-2.5 py-1.5" style={{ background: "var(--color-card)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
              Current
            </p>
          </div>
        </div>

        {/* Suggested */}
        <div
          className="rounded-xl overflow-hidden border"
          style={{ borderColor: `${suggestedPalette.c1}35` }}
        >
          <div className="h-7 flex">
            {[suggestedPalette.c1, suggestedPalette.c2, suggestedPalette.c3, suggestedPalette.c5, suggestedPalette.c6].map((c, i) => (
              <div key={i} className="flex-1" style={{ background: c }} />
            ))}
          </div>
          <div className="px-2.5 py-1.5" style={{ background: `${suggestedPalette.c1}0c` }}>
            <p className="text-[9px] font-bold uppercase tracking-wider truncate" style={{ color: suggestedPalette.c1 }}>
              {suggestedPalette.name}
            </p>
          </div>
        </div>
      </div>

      {/* CTA buttons */}
      <div className="px-4 pb-4 flex items-center gap-2">
        <button
          disabled={transitioning}
          onClick={handleSwitch}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap disabled:opacity-60 text-white"
          style={{ background: suggestedPalette.c1 }}
        >
          {transitioning ? (
            <>
              <i className="ri-loader-4-line animate-spin" />
              Switching...
            </>
          ) : (
            <>
              <i className="ri-palette-fill" />
              Switch to {suggestedPalette.name}
            </>
          )}
        </button>
        <button
          onClick={handleKeep}
          className="px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer transition-all whitespace-nowrap hover:opacity-80"
          style={{
            borderColor: `${suggestedPalette.c1}25`,
            color: "var(--color-ink-muted)",
            background: "var(--color-card)",
          }}
        >
          Keep current
        </button>
      </div>
    </div>
  );
}