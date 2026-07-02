import { useState, useEffect } from "react";
import { useUnitPreferences, TempUnit, DistanceUnit, detectTempUnit, detectDistanceUnit } from "@/hooks/useUnitPreferences";
import { getActivePalette, PALETTES, savePalette, applyPalette, type SitePalette } from "@/lib/palette";
import { clearLocaleOverride, getSavedLocaleOverride, detectLocaleTheme, saveLocaleOverride, REGIONAL_THEMES } from "@/lib/themeLocale";

interface Props {
  userId: string;
}

type OptionItem<T extends string> = { value: T; label: string; sub: string };

const TEMP_OPTIONS: OptionItem<TempUnit>[] = [
  { value: "auto", label: "Auto (browser)", sub: "Detected from your device locale" },
  { value: "celsius", label: "Celsius (°C)", sub: "Used in AU, EU, most of the world" },
  { value: "fahrenheit", label: "Fahrenheit (°F)", sub: "Used in US" },
];

const DISTANCE_OPTIONS: OptionItem<DistanceUnit>[] = [
  { value: "auto", label: "Auto (browser)", sub: "Detected from your device locale" },
  { value: "metric", label: "Metric (km, m)", sub: "Used in AU, EU, most of the world" },
  { value: "imperial", label: "Imperial (mi, ft)", sub: "Used in US, UK" },
];

function OptionRow<T extends string>({
  option,
  selected,
  onSelect,
  color,
}: {
  option: OptionItem<T>;
  selected: boolean;
  onSelect: () => void;
  color: string;
}) {
  return (
    <button
      onClick={onSelect}
      className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl border transition-all cursor-pointer text-left"
      style={selected
        ? { borderColor: `${color}40`, backgroundColor: `${color}10` }
        : { borderColor: "rgba(255,255,255,0.07)", backgroundColor: "rgba(255,255,255,0.02)" }}
    >
      <div
        className="w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all"
        style={selected
          ? { borderColor: color, backgroundColor: color }
          : { borderColor: "rgba(255,255,255,0.2)", backgroundColor: "transparent" }}
      >
        {selected && <div className="w-1.5 h-1.5 rounded-full bg-[#0d0d0d]" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold" style={{ color: selected ? "white" : "rgba(255,255,255,0.55)" }}>{option.label}</p>
        <p className="text-[10px] text-white/25 leading-tight mt-0.5">{option.sub}</p>
      </div>
    </button>
  );
}

// ── Region & Theme section ────────────────────────────────────────────────────
function RegionThemeSection() {
  const [palette, setPalette] = useState<SitePalette>(getActivePalette);
  const [showPicker, setShowPicker] = useState(false);
  const [search, setSearch] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const override = getSavedLocaleOverride();
  const isManual = override !== null;
  const autoTheme = detectLocaleTheme();

  useEffect(() => {
    function sync() { setPalette(getActivePalette()); }
    window.addEventListener("offgrid:palette-auto-applied", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("offgrid:palette-auto-applied", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2000);
  }

  function applyPaletteChoice(p: SitePalette) {
    savePalette(p.id);
    applyPalette(p);
    saveLocaleOverride({ paletteId: p.id, themeId: p.id, regionLabel: p.name, regionCode: "manual" });
    setPalette(p);
    window.dispatchEvent(new CustomEvent("offgrid:palette-auto-applied"));
    window.dispatchEvent(new StorageEvent("storage", { key: "offgrid-palette", newValue: p.id, storageArea: localStorage }));
    setShowPicker(false);
    showToast(`${p.name} applied`);
  }

  function resetToAuto() {
    clearLocaleOverride();
    const pal = PALETTES.find((p) => p.id === autoTheme.paletteId) ?? PALETTES[0];
    savePalette(pal.id);
    applyPalette(pal);
    setPalette(pal);
    window.dispatchEvent(new CustomEvent("offgrid:palette-auto-applied"));
    window.dispatchEvent(new StorageEvent("storage", { key: "offgrid-palette", newValue: pal.id, storageArea: localStorage }));
    showToast(`Auto-detected: ${pal.name}`);
  }

  const filteredThemes = REGIONAL_THEMES.filter((t) =>
    !search || t.label.toLowerCase().includes(search.toLowerCase()) || t.region.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${palette.build}20` }}>
          <i className="ri-palette-line text-xs" style={{ color: palette.build }} />
        </div>
        <div>
          <p className="text-xs font-bold text-white">Region &amp; Colour Theme</p>
          <p className="text-[9px] text-white/30">
            {isManual ? "Manual override active" : `Auto-detected: ${autoTheme.regionLabel}`}
          </p>
        </div>
      </div>

      {/* Current palette card */}
      <div
        className="flex items-center gap-3 px-3 py-3 rounded-xl border mb-2"
        style={{ background: `${palette.build}0d`, borderColor: `${palette.build}30` }}
      >
        <div className="flex items-center gap-1 flex-shrink-0">
          <div className="w-4 h-4 rounded-full" style={{ background: palette.learn }} />
          <div className="w-4 h-4 rounded-full" style={{ background: palette.build }} />
          <div className="w-4 h-4 rounded-full" style={{ background: palette.connect }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-white truncate">{palette.name}</p>
          <p className="text-[10px] text-white/35 truncate">{palette.tagline}</p>
        </div>
        {isManual && (
          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0 whitespace-nowrap" style={{ background: `${palette.build}20`, color: palette.build }}>
            Manual
          </span>
        )}
      </div>

      {/* Action buttons */}
      <div className="flex gap-2 mb-2">
        <button
          onClick={() => setShowPicker((v) => !v)}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
          style={{
            background: showPicker ? `${palette.build}15` : "rgba(255,255,255,0.04)",
            borderColor: showPicker ? `${palette.build}40` : "rgba(255,255,255,0.08)",
            color: showPicker ? palette.build : "rgba(255,255,255,0.5)",
          }}
        >
          <i className="ri-global-line text-xs" />
          Change Region
        </button>
        <button
          onClick={resetToAuto}
          disabled={!isManual}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-35"
          style={{
            background: isManual ? "color-mix(in srgb, var(--color-learn) 8%, transparent)" : "rgba(255,255,255,0.02)",
            borderColor: isManual ? "color-mix(in srgb, var(--color-learn) 25%, transparent)" : "rgba(255,255,255,0.06)",
            color: isManual ? "var(--color-learn)" : "rgba(255,255,255,0.25)",
          }}
        >
          <i className="ri-refresh-line text-xs" />
          {isManual ? "Reset to Auto" : "Auto-detect"}
        </button>
      </div>

      {/* Region picker */}
      {showPicker && (
        <div className="rounded-xl border overflow-hidden mb-2" style={{ background: "color-mix(in srgb, #0000.3)", borderColor: "rgba(255,255,255,0.08)" }}>
          <div className="px-3 py-2 border-b border-white/6">
            <div className="flex items-center gap-2 rounded-lg px-2.5 py-1.5" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <i className="ri-search-line text-xs text-white/30" />
              <input
                type="text"
                placeholder="Search regions..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="flex-1 bg-transparent outline-none text-xs text-white/70 placeholder-white/25"
                autoFocus
              />
            </div>
          </div>
          <div className="max-h-[220px] overflow-y-auto" style={{ scrollbarWidth: "none" }}>
            {filteredThemes.map((t) => {
              const p = PALETTES.find((pal) => pal.id === t.paletteId);
              if (!p) return null;
              const isActive = p.id === palette.id;
              return (
                <button
                  key={t.id}
                  onClick={() => applyPaletteChoice(p)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-left transition-all cursor-pointer"
                  style={{ background: isActive ? `${p.build}12` : "transparent" }}
                  onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = isActive ? `${p.build}12` : "transparent"; }}
                >
                  <span className="text-base leading-none flex-shrink-0">{t.flag}</span>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ background: p.learn }} />
                    <div className="w-2.5 h-2.5 rounded-full" style={{ background: p.build }} />
                    <div className="w-2.5 h-2.5 rounded-full" style={{ background: p.connect }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate" style={{ color: isActive ? p.build : "rgba(255,255,255,0.7)" }}>{t.label}</p>
                    <p className="text-[10px] text-white/30 truncate">{t.region}</p>
                  </div>
                  {isActive && <i className="ri-check-line text-xs flex-shrink-0" style={{ color: p.build }} />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Toast */}
      {toastMsg && (
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold"
          style={{ background: `${palette.build}15`, border: `1px solid ${palette.build}30`, color: palette.build }}
        >
          <i className="ri-check-line text-xs" />
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default function SystemPreferences({ userId }: Props) {
  const { prefs, updatePrefs, saving } = useUnitPreferences(userId);

  const detectedTemp = detectTempUnit();
  const detectedDistance = detectDistanceUnit();

  return (
    <div className="flex flex-col gap-5">

      {/* Region & Theme */}
      <RegionThemeSection />

      {/* Divider */}
      <div className="h-px bg-white/6" />

      {/* Temperature */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] flex-shrink-0">
            <i className="ri-temp-hot-line text-[var(--color-warning)] text-xs" />
          </div>
          <div>
            <p className="text-xs font-bold text-white">Temperature</p>
            {prefs.temperature === "auto" && (
              <p className="text-[9px] text-white/30">Auto-detected: <span className="text-[var(--color-warning)]/70">{detectedTemp === "celsius" ? "°C" : "°F"}</span></p>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          {TEMP_OPTIONS.map((opt) => (
            <OptionRow
              key={opt.value}
              option={opt}
              selected={prefs.temperature === opt.value}
              onSelect={() => updatePrefs({ temperature: opt.value })}
              color="#f59e0b"
            />
          ))}
        </div>
      </div>

      {/* Distance */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg bg-[#38bdf8]/15 flex-shrink-0">
            <i className="ri-ruler-line text-[#38bdf8] text-xs" />
          </div>
          <div>
            <p className="text-xs font-bold text-white">Distance &amp; Length</p>
            {prefs.distance === "auto" && (
              <p className="text-[9px] text-white/30">Auto-detected: <span className="text-[#38bdf8]/70">{detectedDistance === "metric" ? "km / m" : "mi / ft"}</span></p>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          {DISTANCE_OPTIONS.map((opt) => (
            <OptionRow
              key={opt.value}
              option={opt}
              selected={prefs.distance === opt.value}
              onSelect={() => updatePrefs({ distance: opt.value })}
              color="#38bdf8"
            />
          ))}
        </div>
      </div>

      {/* VPN note */}
      <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl bg-white/3 border border-white/6">
        <i className="ri-shield-keyhole-line text-white/25 text-sm flex-shrink-0 mt-0.5" />
        <p className="text-[10px] text-white/30 leading-relaxed">
          Using a VPN? Your browser locale may not match your actual location. Use the manual overrides above to set your preferred units and region.
        </p>
      </div>

      {saving && (
        <div className="flex items-center gap-2 text-[10px] text-white/30">
          <i className="ri-loader-4-line animate-spin text-xs" />
          Saving preferences...
        </div>
      )}
    </div>
  );
}
