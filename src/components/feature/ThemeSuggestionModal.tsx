/**
 * ThemeSuggestionModal — Shown when a location in a different region is selected.
 * Gives a rich side-by-side before/after preview before committing to a theme switch.
 * User can also always change theme in Profile > Appearance.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { PALETTES, applyPalette, savePalette, getActivePalette, type SitePalette } from "@/lib/palette";
import { getThemeForCountry, getSavedLocaleOverride, saveLocaleOverride } from "@/lib/themeLocale";

interface Props {
  /** ISO country code of newly selected location (e.g. "NZ", "AU") */
  newCountryCode: string;
  /** Human label for the new country/region */
  newRegionLabel: string;
  /** Called when user makes a decision (switch, keep, dismiss) */
  onClose: () => void;
}

// ── Mini palette preview card ────────────────────────────────────────────────

interface PalettePreviewCardProps {
  palette: SitePalette;
  label: string;
  isActive?: boolean;
  badge?: string;
}

function PalettePreviewCard({ palette, label, isActive, badge }: PalettePreviewCardProps) {
  return (
    <div
      className="flex-1 rounded-xl overflow-hidden border-2 transition-all"
      style={{
        borderColor: isActive ? palette.c1 : "var(--color-surface-border)",
        minWidth: 0,
      }}
    >
      {/* Top color strip — 7 swatches */}
      <div className="flex h-6">
        {[palette.c1, palette.c2, palette.c3, palette.c4, palette.c5, palette.c6, palette.c7].map(
          (color, i) => (
            <div key={i} className="flex-1" style={{ background: color }} />
          )
        )}
      </div>

      {/* UI preview mockup */}
      <div className="p-3 space-y-2" style={{ background: "var(--color-card)" }}>
        {/* Nav bar mockup */}
        <div
          className="flex items-center gap-1.5 px-2 py-1.5 rounded-md"
          style={{ background: `${palette.c1}15` }}
        >
          <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: palette.c1 }} />
          <div className="h-1.5 rounded-full flex-1" style={{ background: `${palette.c1}40` }} />
          <div className="h-1.5 w-8 rounded-full flex-shrink-0" style={{ background: `${palette.c2}60` }} />
        </div>

        {/* Stat card mockup */}
        <div className="grid grid-cols-3 gap-1">
          {[palette.c1, palette.c2, palette.c3].map((c, i) => (
            <div
              key={i}
              className="rounded-md p-1.5 flex flex-col items-center gap-1"
              style={{ background: `${c}10`, border: `1px solid ${c}20` }}
            >
              <div className="w-2 h-2 rounded-full" style={{ background: c }} />
              <div className="h-1 rounded-full w-full" style={{ background: `${c}40` }} />
            </div>
          ))}
        </div>

        {/* CTA button mockup */}
        <div
          className="w-full h-5 rounded-lg flex items-center justify-center"
          style={{ background: palette.c1 }}
        >
          <div className="h-1.5 w-10 rounded-full bg-white/60" />
        </div>
      </div>

      {/* Label */}
      <div
        className="px-3 py-2 flex items-center justify-between"
        style={{
          background: isActive ? `${palette.c1}08` : "var(--color-surface-subtle)",
          borderTop: "1px solid var(--color-surface-border)",
        }}
      >
        <div>
          <p className="text-[10px] font-extrabold" style={{ color: "var(--color-ink)" }}>
            {palette.name}
          </p>
          <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
            {label}
          </p>
        </div>
        {badge && (
          <span
            className="text-[8px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap"
            style={{ background: `${palette.c1}15`, color: palette.c1 }}
          >
            {badge}
          </span>
        )}
      </div>
    </div>
  );
}

// ── Main modal ───────────────────────────────────────────────────────────────

export default function ThemeSuggestionModal({ newCountryCode, newRegionLabel, onClose }: Props) {
  const navigate = useNavigate();
  const [currentPalette, setCurrentPalette] = useState<SitePalette | null>(null);
  const [suggestedPalette, setSuggestedPalette] = useState<SitePalette | null>(null);
  const [visible, setVisible] = useState(false);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (!newCountryCode) return;

    // Get current
    const current = getActivePalette();

    // Get suggestion
    const suggestion = getThemeForCountry(newCountryCode);
    if (!suggestion) { onClose(); return; }

    const pal = PALETTES.find((p) => p.id === suggestion.paletteId);
    if (!pal) { onClose(); return; }

    // If they're the same, no need to show
    if (current.id === pal.id) { onClose(); return; }

    // Check if blocked (user explicitly told us never)
    try {
      const dismissed = localStorage.getItem("offgrid_theme_modal_never");
      if (dismissed === "1") { onClose(); return; }
    } catch { /* ignore */ }

    setCurrentPalette(current);
    setSuggestedPalette(pal);
    setVisible(true);
  }, [newCountryCode, onClose]);

  const handleSwitch = useCallback(async () => {
    if (!suggestedPalette) return;
    setApplying(true);
    try {
      savePalette(suggestedPalette.id);
      applyPalette(suggestedPalette);
      saveLocaleOverride({
        paletteId: suggestedPalette.id,
        themeId: suggestedPalette.id,
        regionLabel: newRegionLabel,
        regionCode: newCountryCode.toUpperCase(),
      });
      // Small delay so user sees the "applying..." state
      await new Promise((r) => setTimeout(r, 600));
    } finally {
      setApplying(false);
    }
    setVisible(false);
    onClose();
  }, [suggestedPalette, newRegionLabel, newCountryCode, onClose]);

  const handleKeep = useCallback(() => {
    setVisible(false);
    onClose();
  }, [onClose]);

  const handleNever = useCallback(() => {
    try { localStorage.setItem("offgrid_theme_modal_never", "1"); } catch { /* ignore */ }
    setVisible(false);
    onClose();
  }, [onClose]);

  const handleGoToProfile = useCallback(() => {
    setVisible(false);
    onClose();
    navigate("/profile#appearance-card");
  }, [navigate, onClose]);

  if (!visible || !currentPalette || !suggestedPalette) return null;

  return (
    <div className="fixed inset-0 z-[280] flex items-center justify-center px-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/25 backdrop-blur-sm"
        onClick={handleKeep}
      />

      {/* Modal */}
      <div
        className="relative w-full max-w-md rounded-2xl overflow-hidden"
        style={{
          background: "var(--color-card)",
          border: "1px solid var(--color-surface-border)",
          boxShadow: "0 24px 60px rgba(0,0,0,0.18)",
        }}
      >
        {/* Header */}
        <div
          className="flex items-center gap-3 px-5 py-4 border-b"
          style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-subtle)" }}
        >
          <div
            className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: `${suggestedPalette.c1}15` }}
          >
            <i className="ri-palette-line text-base" style={{ color: suggestedPalette.c1 }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
              New region detected
            </p>
            <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
              Your location is in <strong>{newRegionLabel}</strong> — we have a matching theme
            </p>
          </div>
          <button
            onClick={handleKeep}
            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
            style={{ color: "var(--color-ink-faint)" }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* Side-by-side preview */}
        <div className="px-5 pt-4 pb-3">
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
            Theme preview
          </p>
          <div className="flex gap-3">
            <PalettePreviewCard
              palette={currentPalette}
              label="Current"
              badge="Active"
            />
            {/* Arrow */}
            <div className="flex items-center justify-center flex-shrink-0">
              <div
                className="w-7 h-7 flex items-center justify-center rounded-full"
                style={{ background: `${suggestedPalette.c1}12` }}
              >
                <i className="ri-arrow-right-line text-xs" style={{ color: suggestedPalette.c1 }} />
              </div>
            </div>
            <PalettePreviewCard
              palette={suggestedPalette}
              label={newRegionLabel}
              isActive
              badge="Suggested"
            />
          </div>
        </div>

        {/* Palette description */}
        <div
          className="mx-5 mb-4 px-3 py-2.5 rounded-xl"
          style={{ background: `${suggestedPalette.c1}08`, border: `1px solid ${suggestedPalette.c1}20` }}
        >
          <p className="text-[11px] font-bold mb-0.5" style={{ color: suggestedPalette.c1 }}>
            {suggestedPalette.name}
          </p>
          <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            {suggestedPalette.tagline}
          </p>
        </div>

        {/* Actions */}
        <div className="px-5 pb-4 space-y-2">
          <button
            onClick={handleSwitch}
            disabled={applying}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 disabled:opacity-60"
            style={{ background: suggestedPalette.c1 }}
          >
            {applying ? (
              <><i className="ri-loader-4-line animate-spin text-sm" /> Applying...</>
            ) : (
              <><i className="ri-palette-line text-sm" /> Switch to {suggestedPalette.name}</>
            )}
          </button>

          <button
            onClick={handleKeep}
            className="w-full py-2.5 rounded-xl text-sm font-semibold cursor-pointer transition-all hover:opacity-80"
            style={{ color: "var(--color-ink-muted)", background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}
          >
            Keep current theme
          </button>

          {/* Footer links */}
          <div className="flex items-center justify-between pt-1">
            <button
              onClick={handleGoToProfile}
              className="text-[10px] font-semibold cursor-pointer hover:underline"
              style={{ color: "var(--color-ink-faint)" }}
            >
              <i className="ri-user-settings-line text-[9px] mr-1" />
              Manage themes in Profile →
            </button>
            <button
              onClick={handleNever}
              className="text-[10px] cursor-pointer hover:underline"
              style={{ color: "var(--color-ink-faint)" }}
            >
              Don&apos;t ask again
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Hook for triggering the modal from LocationWizardModal and GeoLocator ───

export function useThemeSuggestionModal() {
  const [modalState, setModalState] = useState<{
    countryCode: string;
    regionLabel: string;
  } | null>(null);

  const suggest = useCallback((countryCode: string, regionLabel: string) => {
    if (!countryCode) return;
    // Check if blocked
    try {
      const never = localStorage.getItem("offgrid_theme_modal_never");
      if (never === "1") return;
    } catch { /* ignore */ }

    const override = getSavedLocaleOverride();
    const savedRegion = override?.regionCode;
    const newCountry = countryCode.toUpperCase();
    // Skip if user manually set this same country already
    const isManualSameCountry = override?.source === "user-override" && savedRegion === newCountry;
    if (isManualSameCountry) return;

    const suggestion = getThemeForCountry(countryCode);
    if (!suggestion) return;
    const current = getActivePalette();
    if (current.id === suggestion.paletteId) return;

    setModalState({ countryCode, regionLabel });
  }, []);

  const dismiss = useCallback(() => setModalState(null), []);

  return { modalState, suggest, dismiss };
}