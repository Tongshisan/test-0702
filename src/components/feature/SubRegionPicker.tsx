/**
 * SubRegionPicker
 *
 * A compact inline picker that lets users correct their detected state/province.
 * Rendered inside the palette switcher dropdown footer.
 * Only shows for countries that have sub-region data (AU, US, ZA, CA, NZ, GB).
 * Shows "known for" taglines so users understand the character of each region.
 */
import { useState, useEffect } from "react";
import {
  getSubRegions,
  getSubRegionTypeName,
  getSavedSubRegionOverride,
  saveSubRegionOverride,
  clearSubRegionOverride,
  REGION_STORAGE_KEY,
  type SubRegionOption,
} from "@/lib/regionData";
import { getThemeForSubRegion, saveLocaleOverride } from "@/lib/themeLocale";
import { THEME_PALETTE_VARIANTS } from "@/lib/themePalettes";
import { applyPalette } from "@/lib/palette";
import { safeParseJson } from "@/lib/safeStorage";

interface Props {
  /** ISO country code from the active region e.g. "AU", "US", "ZA" */
  countryCode: string;
  onChanged?: () => void;
}

function readDetectedSubRegion(): { label: string; code: string } | null {
  try {
    const raw = localStorage.getItem(REGION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = safeParseJson(raw, null) as { subRegion?: string; subRegionCode?: string } | null;
    if (parsed?.subRegion) return { label: parsed.subRegion, code: parsed.subRegionCode ?? "" };
    return null;
  } catch { return null; }
}

export default function SubRegionPicker({ countryCode, onChanged }: Props) {
  const subRegions = getSubRegions(countryCode);
  const typeName   = getSubRegionTypeName(countryCode);

  const [override, setOverride]     = useState(getSavedSubRegionOverride);
  const [detected, setDetected]     = useState(readDetectedSubRegion);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch]         = useState("");

  // Re-read detected sub-region when storage changes (IP detection may complete after mount)
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key === REGION_STORAGE_KEY) setDetected(readDetectedSubRegion());
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  if (subRegions.length === 0) return null;

  const activeCode  = override?.subRegionCode ?? detected?.code ?? null;
  const activeLabel = override?.subRegionLabel ?? detected?.label ?? null;

  // Find the active sub-region's knownFor tagline
  const activeSubRegion = activeCode
    ? subRegions.find((s) => s.code === activeCode)
    : null;
  const activeKnownFor = activeSubRegion?.knownFor ?? null;

  const filtered = search.trim()
    ? subRegions.filter((s) => s.label.toLowerCase().includes(search.toLowerCase()))
    : subRegions;

  function select(sub: SubRegionOption) {
    saveSubRegionOverride({
      countryCode,
      subRegionCode: sub.code,
      subRegionLabel: sub.label,
    });
    setOverride({ countryCode, subRegionCode: sub.code, subRegionLabel: sub.label });

    // Apply the state's preferred theme + palette variant automatically
    const themeResult = getThemeForSubRegion(sub.code, countryCode);
    if (themeResult) {
      const variants = THEME_PALETTE_VARIANTS[themeResult.themeId] ?? [];
      // Use the state's defaultVariantId if available, otherwise first variant
      const preferredVariant = sub.defaultVariantId
        ? (variants.find((v) => v.id === sub.defaultVariantId) ?? variants[0])
        : variants[0];
      if (preferredVariant) {
        applyPalette(preferredVariant.palette);
        saveLocaleOverride({
          paletteId: preferredVariant.palette.id,
          themeId: themeResult.themeId,
          regionLabel: sub.label,
          regionCode: countryCode,
        });
      }
    }

    setPickerOpen(false);
    setSearch("");
    onChanged?.();
  }

  function reset() {
    clearSubRegionOverride();
    setOverride(null);
    setPickerOpen(false);
    setSearch("");
    onChanged?.();
  }

  const border    = "#e0dbd0";
  const textFaint = "#a0b0a4";
  const textMuted = "#6b7c6e";
  const accent    = "var(--color-learn)";

  return (
    <div style={{ borderTop: `1px solid ${border}` }}>
      {/* Trigger row */}
      <button
        onClick={() => setPickerOpen((v) => !v)}
        className="w-full flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors text-left"
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-learn) 6%, transparent)"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <i className="ri-map-pin-line text-xs" style={{ color: activeLabel ? accent : textFaint }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[10px] font-semibold truncate" style={{ color: activeLabel ? "#1c2b1e" : textFaint }}>
            {activeLabel ?? `Set your ${typeName}`}
          </div>
          {activeKnownFor ? (
            <div className="text-[9px] truncate" style={{ color: textFaint }}>
              {activeKnownFor}
            </div>
          ) : (
            <div className="text-[9px]" style={{ color: textFaint }}>
              {override
                ? "Manually set — tap to change"
                : activeLabel
                  ? "Auto-detected — tap to correct"
                  : `Personalise to your ${typeName.toLowerCase()}`}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {override && (
            <button
              onClick={(e) => { e.stopPropagation(); reset(); }}
              className="w-4 h-4 flex items-center justify-center rounded-full cursor-pointer transition-colors"
              style={{ color: textFaint }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#e53e3e"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
              title="Clear override"
            >
              <i className="ri-close-line text-[9px]" />
            </button>
          )}
          {pickerOpen
            ? <i className="ri-arrow-up-s-line text-xs" style={{ color: textFaint }} />
            : <i className="ri-arrow-down-s-line text-xs" style={{ color: textFaint }} />
          }
        </div>
      </button>

      {/* Picker panel */}
      {pickerOpen && (
        <div
          className="mx-2 mb-2 rounded-xl overflow-hidden"
          style={{ border: `1px solid ${border}`, background: "#fafaf8" }}
        >
          {/* Search */}
          <div className="px-2.5 py-2" style={{ borderBottom: `1px solid ${border}` }}>
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg" style={{ background: "white", border: `1px solid ${border}` }}>
              <i className="ri-search-line text-xs flex-shrink-0" style={{ color: textFaint }} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${typeName.toLowerCase()}…`}
                className="flex-1 text-xs bg-transparent outline-none"
                style={{ color: "#1c2b1e" }}
                autoFocus
              />
              {search && (
                <button onClick={() => setSearch("")} className="cursor-pointer">
                  <i className="ri-close-line text-[10px]" style={{ color: textFaint }} />
                </button>
              )}
            </div>
          </div>

          {/* List */}
          <div className="max-h-[220px] overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="text-center text-[10px] py-3" style={{ color: textFaint }}>No results</p>
            ) : (
              filtered.map((sub) => {
                const isActive = sub.code === activeCode;
                return (
                  <button
                    key={sub.code}
                    onClick={() => select(sub)}
                    className="w-full flex items-center justify-between px-3 py-2 text-left cursor-pointer transition-colors"
                    style={{ background: isActive ? "color-mix(in srgb, var(--color-learn) 10%, transparent)" : "transparent" }}
                    onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-learn) 6%, transparent)"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = isActive ? "color-mix(in srgb, var(--color-learn) 10%, transparent)" : "transparent"; }}
                  >
                    <div className="flex items-start gap-2 flex-1 min-w-0">
                      <span
                        className="text-[9px] font-bold w-8 flex-shrink-0 mt-0.5"
                        style={{ color: isActive ? accent : textFaint }}
                      >
                        {sub.code}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium" style={{ color: isActive ? accent : textMuted }}>
                          {sub.label}
                        </div>
                        {sub.knownFor && (
                          <div className="text-[9px] leading-tight mt-0.5 truncate" style={{ color: isActive ? "color-mix(in srgb, var(--color-learn) 65%, transparent)" : textFaint }}>
                            {sub.knownFor}
                          </div>
                        )}
                      </div>
                    </div>
                    {isActive && (
                      <i className="ri-check-line text-xs flex-shrink-0 ml-2" style={{ color: accent }} />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
