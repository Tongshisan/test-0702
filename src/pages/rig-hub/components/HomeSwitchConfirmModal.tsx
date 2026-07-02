import { useState, useEffect, useCallback } from "react";
import Portal from "@/components/base/Portal";
import { type LocationProfile } from "@/lib/systemData";
import {
  getSuggestedPaletteForLocation,
  shouldPromptThemeChange,
} from "@/components/feature/RegionalThemeConsentBanner";
import { PALETTES, applyPaletteWithTransition } from "@/lib/palette";

interface HomeSwitchConfirmModalProps {
  isOpen: boolean;
  existingHome: LocationProfile | null;
  newCountry: string | null;
  newLocationName?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function HomeSwitchConfirmModal({
  isOpen,
  existingHome,
  newCountry,
  newLocationName,
  onConfirm,
  onCancel,
}: HomeSwitchConfirmModalProps) {
  const [switchTheme, setSwitchTheme] = useState(true);
  const [themeSuggestion, setThemeSuggestion] = useState<{
    paletteId: string;
    regionLabel: string;
    paletteName: string;
    currentPaletteName: string;
    currentPaletteId: string;
    primaryColor: string;
  } | null>(null);

  const resolvePaletteName = (id: string): string => {
    const p = PALETTES.find((pal) => pal.id === id);
    return p?.name ?? id;
  };

  useEffect(() => {
    if (!isOpen) {
      setThemeSuggestion(null);
      return;
    }
    const suggestion = newCountry
      ? getSuggestedPaletteForLocation(newCountry, newLocationName ?? undefined, undefined)
      : null;
    const currentId = localStorage.getItem("offgrid-palette") ?? "earthy";
    const currentName = resolvePaletteName(currentId);

    if (suggestion && shouldPromptThemeChange(suggestion.paletteId)) {
      const suggestedPalette = PALETTES.find((p) => p.id === suggestion.paletteId);
      setThemeSuggestion({
        paletteId: suggestion.paletteId,
        regionLabel: suggestion.regionLabel,
        paletteName: suggestedPalette?.name ?? suggestion.paletteId,
        currentPaletteName: currentName,
        currentPaletteId: currentId,
        primaryColor: suggestedPalette?.c1 ?? "#8a6a2a",
      });
      setSwitchTheme(true);
    } else {
      setThemeSuggestion(null);
    }
  }, [isOpen, newCountry, newLocationName]);

  const handleConfirm = useCallback(() => {
    if (themeSuggestion && switchTheme) {
      applyPaletteWithTransition(themeSuggestion.paletteId);
    }
    onConfirm();
  }, [themeSuggestion, switchTheme, onConfirm]);

  if (!isOpen) return null;

  return (
    <Portal>
      <div className="fixed inset-0 z-[300] flex items-center justify-center" style={{ background: "rgba(0,0,0,0.4)" }}>
        <div className="rounded-2xl p-5 mx-4 max-w-sm w-full" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
              <i className="ri-home-4-line text-lg" style={{ color: "var(--color-warning)" }} />
            </div>
            <div>
              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Change Home location?</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                Your current Home is {existingHome?.name ?? "another location"}. Only one location can be Home at a time.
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
                <strong style={{ color: "var(--color-ink)" }}>Only one Home at a time.</strong>{" "}
                Setting this as Home will replace {existingHome?.name ?? "the current one"}.
              </p>
            </div>
          </div>

          {/* Country change block */}
          {existingHome?.country && newCountry && existingHome.country.toLowerCase() !== newCountry.toLowerCase() && (
            <div
              className="p-3 rounded-xl border mb-3"
              style={{
                background: "color-mix(in srgb, var(--color-danger) 6%, var(--color-surface))",
                borderColor: "color-mix(in srgb, var(--color-danger) 20%, var(--color-surface-border))",
              }}
            >
              <div className="flex items-start gap-2">
                <i className="ri-alert-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
                <div className="space-y-1">
                  <p className="text-[11px] font-bold" style={{ color: "var(--color-danger)" }}>Country change detected</p>
                  <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    You&apos;re moving your Home from <strong>{existingHome.country}</strong> to <strong>{newCountry}</strong>. This affects regulations, voltage defaults, shore power inlet standards, and road-legal constraints.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Theme switch section */}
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
              onClick={onCancel}
              className="flex-1 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-success)" }}
            >
              <i className="ri-home-4-fill text-[10px]" />Make This Home
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}