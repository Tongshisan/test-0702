/**
 * RegionalWelcomeModal — v3
 *
 * Flow:
 * 1. Detects country from timezone (reliable) — never tries to guess state from IP
 * 2. If country is AU (or other multi-state country), shows a friendly state picker
 * 3. For single-palette countries, shows the standard "we matched your region" view
 * 4. User picks their state → correct palette applied → saved
 */
import { useState, useEffect, useMemo } from "react";
import { detectLocaleTheme, getSavedLocaleOverride, saveLocaleOverride, REGIONAL_THEMES } from "@/lib/themeLocale";
import { PALETTES, applyPalette, savePalette, loadSavedPaletteId, getSetupLatitude } from "@/lib/palette";
import { getSlidesForPalette } from "@/lib/heroSlides";
// Event constants — previously from deleted ActiveHeroConcept
const EVT_SPLASH_READY = "offgrid:splash-ready";
const EVT_MODAL_DISMISSED = "offgrid:modal-dismissed";
const EVT_MODAL_WILL_SHOW = "offgrid:modal-will-show";
import { SPLASH_HANDLED_KEY } from "@/components/feature/SplashScreen";

const SHOWN_KEY = "offgrid-regional-welcome-shown";
function hasBeenShown(): boolean {
  try { return sessionStorage.getItem(SHOWN_KEY) === "1"; } catch { return false; }
}
function markShown(): void {
  try { sessionStorage.setItem(SHOWN_KEY, "1"); } catch { /* ignore */ }
}
function splashHandledLocation(): boolean {
  try { return sessionStorage.getItem(SPLASH_HANDLED_KEY) === "1"; } catch { return false; }
}

// Australian states with their palette mappings
const AU_STATES = [
  { code: "VIC", label: "Victoria",            knownFor: "Great Ocean Road, Dandenong Ranges", paletteId: "temperate-south",     flag: "🌿" },
  { code: "NSW", label: "New South Wales",      knownFor: "Pacific coast, Blue Mountains",      paletteId: "coastal-nsw",         flag: "🌊" },
  { code: "QLD", label: "Queensland",           knownFor: "Tropical reef, intense sun",          paletteId: "queensland-tropical", flag: "☀️" },
  { code: "WA",  label: "Western Australia",    knownFor: "Kimberley, Indian Ocean",             paletteId: "western-australia",   flag: "🔴" },
  { code: "SA",  label: "South Australia",      knownFor: "Barossa Valley, Flinders Ranges",     paletteId: "south-australia",     flag: "🍇" },
  { code: "TAS", label: "Tasmania",             knownFor: "Wild rainforest, rugged coast",        paletteId: "temperate-south",     flag: "🌲" },
  { code: "ACT", label: "ACT",                  knownFor: "Bush capital, eucalyptus plateau",     paletteId: "coastal-nsw",         flag: "🏛️" },
  { code: "NT",  label: "Northern Territory",   knownFor: "Red Centre, Uluru, Top End",           paletteId: "outback",             flag: "🏜️" },
];

// Group the regional themes for the full picker
const GROUPED_THEMES = REGIONAL_THEMES.reduce<Record<string, typeof REGIONAL_THEMES>>((acc, t) => {
  if (!acc[t.group]) acc[t.group] = [];
  acc[t.group].push(t);
  return acc;
}, {});

const GROUP_ORDER = [
  "Australia", "South Africa", "New Zealand", "Europe & UK",
  "North America", "Asia & Tropics", "Africa", "Latin America",
  "East Asia", "Middle East & N. Africa", "Global",
];

type ModalView = "state-picker" | "region-confirm" | "full-picker";

export default function RegionalWelcomeModal() {
  const [visible, setVisible]   = useState(false);
  const [animIn, setAnimIn]     = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [view, setView]         = useState<ModalView>("state-picker");
  const [pickerSearch, setPickerSearch] = useState("");

  const detected = useMemo(() => detectLocaleTheme(), []);
  const override = getSavedLocaleOverride();

  // Detect country from timezone — reliable even when state isn't
  const detectedCountry = useMemo(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz.startsWith("Australia/")) return "AU";
      if (tz.startsWith("Pacific/Auckland") || tz.startsWith("Pacific/Chatham")) return "NZ";
      if (tz.startsWith("Africa/Johannesburg") || tz.startsWith("Africa/Cape_Town")) return "ZA";
      if (tz.startsWith("Europe/London") || tz.startsWith("Europe/Dublin")) return "GB";
    } catch { /* ignore */ }
    return detected.regionCode !== "GLOBAL" ? detected.regionCode : null;
  }, [detected.regionCode]);

  // For AU, we show the state picker. For others, show region confirm.
  const isAustralia = detectedCountry === "AU";

  const [selectedPaletteId, setSelectedPaletteId] = useState<string>(detected.paletteId);

  const palette = useMemo(
    () => PALETTES.find((p) => p.id === selectedPaletteId) ?? PALETTES[0],
    [selectedPaletteId],
  );
  const regionalTheme = useMemo(
    () => REGIONAL_THEMES.find((t) => t.paletteId === selectedPaletteId),
    [selectedPaletteId],
  );
  const heroSlide = useMemo(
    () => getSlidesForPalette(selectedPaletteId, null)[0] ?? null,
    [selectedPaletteId],
  );

  const shouldShow = useMemo(() => {
    if (hasBeenShown()) return false;
    if (override?.source === "user-override") return false;
    // Splash screen already handled location picking — don't double-show
    if (splashHandledLocation()) return false;
    // Must have detected a real country — don't show for truly unknown regions
    if (!detectedCountry && detected.regionCode === "GLOBAL") return false;
    return true;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!shouldShow) return;
    const onSplashReady = () => {
      // Re-check at event time — splash may have already handled location picking
      // (shouldShow is computed once at mount, before splash runs)
      if (splashHandledLocation()) return;
      window.dispatchEvent(new CustomEvent(EVT_MODAL_WILL_SHOW));
      // For AU state picker, don't pre-apply palette yet — wait for user choice
      if (!isAustralia) {
        applyPalette(palette, getSetupLatitude());
        window.dispatchEvent(new StorageEvent("storage", { key: "offgrid-palette", newValue: palette.id, storageArea: localStorage }));
      }
      setTimeout(() => {
        setVisible(true);
        setTimeout(() => setAnimIn(true), 40);
      }, 650);
    };
    window.addEventListener(EVT_SPLASH_READY, onSplashReady, { once: true });
    return () => window.removeEventListener(EVT_SPLASH_READY, onSplashReady);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShow]);

  useEffect(() => {
    if (!heroSlide?.src) return;
    setImgLoaded(false);
    const img = new Image();
    img.onload = () => setImgLoaded(true);
    img.onerror = () => setImgLoaded(true);
    img.src = heroSlide.src;
  }, [heroSlide?.src]);

  function handlePickState(paletteId: string, stateLabel: string) {
    setSelectedPaletteId(paletteId);
    const pal = PALETTES.find((p) => p.id === paletteId) ?? PALETTES[0];
    applyPalette(pal, getSetupLatitude());
    window.dispatchEvent(new StorageEvent("storage", { key: "offgrid-palette", newValue: pal.id, storageArea: localStorage }));
    savePalette(pal.id);
    const theme = REGIONAL_THEMES.find((t) => t.paletteId === paletteId);
    saveLocaleOverride({
      paletteId: pal.id,
      themeId: theme?.id ?? pal.id,
      regionLabel: stateLabel,
      regionCode: "AU",
    });
    markShown();
    dismiss();
  }

  function handlePickRegion(paletteId: string) {
    setSelectedPaletteId(paletteId);
    const pal = PALETTES.find((p) => p.id === paletteId) ?? PALETTES[0];
    applyPalette(pal, getSetupLatitude());
    window.dispatchEvent(new StorageEvent("storage", { key: "offgrid-palette", newValue: pal.id, storageArea: localStorage }));
    setView("region-confirm");
    setPickerSearch("");
  }

  function handleKeepIt() {
    savePalette(palette.id);
    saveLocaleOverride({
      paletteId: palette.id,
      themeId: regionalTheme?.id ?? palette.id,
      regionLabel: regionalTheme?.region ?? palette.name,
      regionCode: regionalTheme?.regionCode ?? "GLOBAL",
    });
    markShown();
    dismiss();
  }

  function handleUseDefault() {
    const prev = loadSavedPaletteId();
    const prevPal = PALETTES.find((p) => p.id === prev) ?? PALETTES[0];
    applyPalette(prevPal, getSetupLatitude());
    window.dispatchEvent(new StorageEvent("storage", { key: "offgrid-palette", newValue: prevPal.id, storageArea: localStorage }));
    markShown();
    dismiss();
  }

  function dismiss() {
    setAnimIn(false);
    setTimeout(() => {
      setVisible(false);
      // Always fire dismissed — this unblurs the splash no matter which path got here
      window.dispatchEvent(new CustomEvent(EVT_MODAL_DISMISSED));
    }, 380);
  }

  // Filtered themes for full picker
  const filteredGroups = GROUP_ORDER.reduce<Record<string, typeof REGIONAL_THEMES>>((acc, g) => {
    const themes = (GROUPED_THEMES[g] ?? []).filter((t) => {
      if (!pickerSearch) return true;
      const q = pickerSearch.toLowerCase();
      return t.label.toLowerCase().includes(q) || t.region.toLowerCase().includes(q);
    });
    if (themes.length > 0) acc[g] = themes;
    return acc;
  }, {});

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[9995] flex items-center justify-center p-4 sm:p-6"
      style={{
        background: "color-mix(in srgb, #000 50%, transparent)",
        opacity: animIn ? 1 : 0,
        transition: "opacity 0.38s ease",
      }}
    >
      <div
        className="relative w-full max-w-md rounded-2xl overflow-hidden"
        style={{
          transform: animIn ? "translateY(0) scale(1)" : "translateY(20px) scale(0.97)",
          transition: "transform 0.42s cubic-bezier(0.34, 1.4, 0.64, 1)",
          background: "#111815",
          border: "1px solid rgba(255,255,255,0.10)",
          boxShadow: "0 32px 80px color-mix(in srgb, #000 60%, transparent)",
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* ── Full region picker overlay ─────────────────────────────── */}
        {view === "full-picker" && (
          <div className="absolute inset-0 z-10 flex flex-col rounded-2xl overflow-hidden" style={{ background: "#111815" }}>
            <div className="flex items-center gap-3 px-4 py-3 flex-shrink-0" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
              <button
                onClick={() => { setView(isAustralia ? "state-picker" : "region-confirm"); setPickerSearch(""); }}
                className="w-7 h-7 flex items-center justify-center rounded-full cursor-pointer transition-all flex-shrink-0"
                style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.5)" }}
              >
                <i className="ri-arrow-left-line text-sm" />
              </button>
              <p className="text-white text-sm font-semibold flex-1">Choose any region</p>
            </div>
            <div className="px-4 py-2.5 flex-shrink-0">
              <div className="flex items-center gap-2 rounded-lg px-3 py-2" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
                <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                  <i className="ri-search-line text-xs" style={{ color: "rgba(255,255,255,0.3)" }} />
                </div>
                <input
                  type="text"
                  placeholder="Search regions..."
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  className="flex-1 bg-transparent outline-none text-sm"
                  style={{ color: "rgba(255,255,255,0.7)", caretColor: "var(--color-learn)" }}
                  autoFocus
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pb-4" style={{ scrollbarWidth: "none" }}>
              {Object.entries(filteredGroups).map(([group, themes]) => (
                <div key={group} className="mb-3">
                  <p className="text-[10px] font-semibold uppercase tracking-widest px-1 mb-1.5" style={{ color: "rgba(255,255,255,0.25)" }}>{group}</p>
                  <div className="flex flex-col gap-0.5">
                    {themes.map((t) => {
                      const isActive = t.paletteId === selectedPaletteId;
                      return (
                        <button
                          key={t.id}
                          onClick={() => handlePickRegion(t.paletteId)}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-left cursor-pointer transition-all w-full"
                          style={{
                            background: isActive ? "color-mix(in srgb, var(--color-learn) 25%, transparent)" : "transparent",
                            border: isActive ? "1px solid color-mix(in srgb, var(--color-learn) 40%, transparent)" : "1px solid transparent",
                          }}
                        >
                          <span className="text-base leading-none flex-shrink-0 w-6 text-center">{t.flag}</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-white/80 leading-tight truncate">{t.label}</p>
                            <p className="text-[10px] text-white/35 leading-tight mt-0.5 truncate">{t.region}</p>
                          </div>
                          {isActive && <i className="ri-check-line text-xs flex-shrink-0" style={{ color: "var(--color-learn)" }} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── AU State Picker ───────────────────────────────────────────── */}
        {view === "state-picker" && (
          <>
            {/* Header */}
            <div className="px-5 pt-5 pb-4 flex-shrink-0">
              <div className="flex items-start justify-between mb-1">
                <div className="flex items-center gap-2">
                  <span className="text-lg">🇦🇺</span>
                  <p className="text-white font-bold text-base">Where will your build be?</p>
                </div>
                <button
                  onClick={handleUseDefault}
                  className="w-7 h-7 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0 ml-2"
                  style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)" }}
                >
                  <i className="ri-close-line text-sm" />
                </button>
              </div>
              <p className="text-white/40 text-xs leading-relaxed">
                Help us match the look to your part of Australia — we&apos;ll use your state for imagery and colour palette. Purely visual, nothing else changes.
              </p>
            </div>

            {/* State grid */}
            <div className="px-4 pb-2 flex-1 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
              <div className="grid grid-cols-2 gap-2">
                {AU_STATES.map((state) => (
                  <button
                    key={state.code}
                    onClick={() => handlePickState(state.paletteId, state.label)}
                    className="flex items-center gap-3 px-3 py-3 rounded-xl text-left cursor-pointer transition-all w-full"
                    style={{
                      background: "rgba(255,255,255,0.04)",
                      border: "1px solid rgba(255,255,255,0.07)",
                    }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-learn) 15%, transparent)"; (e.currentTarget as HTMLElement).style.borderColor = "color-mix(in srgb, var(--color-learn) 35%, transparent)"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)"; (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.07)"; }}
                  >
                    <span className="text-lg leading-none flex-shrink-0">{state.flag}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-white/85 leading-tight">{state.label}</p>
                      <p className="text-[10px] text-white/30 leading-tight mt-0.5 truncate">{state.knownFor}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div className="px-4 py-3 flex-shrink-0" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setView("full-picker")}
                  className="text-[11px] cursor-pointer transition-all flex items-center gap-1"
                  style={{ color: "rgba(255,255,255,0.3)" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.55)"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.3)"; }}
                >
                  <i className="ri-global-line text-xs" />
                  Not in Australia?
                </button>
                <button
                  onClick={handleUseDefault}
                  className="text-[11px] cursor-pointer transition-all"
                  style={{ color: "rgba(255,255,255,0.25)" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.45)"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.25)"; }}
                >
                  Skip for now
                </button>
              </div>
            </div>
          </>
        )}

        {/* ── Region confirm (non-AU or after full-picker selection) ─── */}
        {view === "region-confirm" && (
          <>
            {/* Hero image */}
            <div className="relative h-44 overflow-hidden flex-shrink-0">
              <div className="absolute inset-0" style={{ background: "#0a120c" }} />
              {heroSlide?.src && (
                <img
                  src={heroSlide.src}
                  alt={regionalTheme?.region ?? palette.name}
                  className="absolute inset-0 w-full h-full object-cover object-top"
                  style={{ opacity: imgLoaded ? 1 : 0, transition: "opacity 0.5s ease" }}
                />
              )}
              <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, transparent 30%, rgba(10,18,12,0.9) 100%)" }} />
              <div className="absolute bottom-3 left-4 flex items-center gap-2.5">
                <span className="text-xl leading-none">{regionalTheme?.flag ?? "🌍"}</span>
                <div>
                  <p className="text-white font-bold text-sm leading-tight">{regionalTheme?.region ?? palette.name}</p>
                  {palette.tagline && <p className="text-white/50 text-[11px] leading-tight mt-0.5">{palette.tagline}</p>}
                </div>
              </div>
              <button
                onClick={() => setView("full-picker")}
                className="absolute bottom-3 right-4 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg cursor-pointer transition-all"
                style={{ background: "color-mix(in srgb, #000 45%, transparent)", border: "1px solid rgba(255,255,255,0.15)", color: "rgba(255,255,255,0.65)" }}
              >
                <i className="ri-map-pin-line text-xs" />
                <span className="text-[11px] font-medium whitespace-nowrap">Change region</span>
              </button>
              <button
                onClick={handleUseDefault}
                className="absolute top-3 right-3 w-7 h-7 flex items-center justify-center rounded-full cursor-pointer"
                style={{ background: "color-mix(in srgb, #000 40%, transparent)", border: "1px solid rgba(255,255,255,0.15)", color: "rgba(255,255,255,0.6)" }}
              >
                <i className="ri-close-line text-sm" />
              </button>
            </div>

            {/* Content */}
            <div className="px-5 py-4 flex-shrink-0">
              <h2 className="text-white font-bold text-base leading-snug mb-1.5">
                Matched to {regionalTheme?.region ?? palette.name}
              </h2>
              <p className="text-white/45 text-xs leading-relaxed mb-4">
                The <span className="text-white/70 font-semibold">{palette.name}</span> palette is queued up. Purely visual, nothing else changes.
              </p>
              <div className="flex gap-2.5">
                <button
                  onClick={handleKeepIt}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-learn)" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.85"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
                >
                  <i className="ri-check-line" />
                  Looks good, keep it
                </button>
                <button
                  onClick={handleUseDefault}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium cursor-pointer whitespace-nowrap"
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.10)", color: "rgba(255,255,255,0.40)" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.09)"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.05)"; }}
                >
                  Use default
                </button>
              </div>
              <p className="text-center text-[10px] text-white/18 mt-3">
                You can always change this in the palette switcher in the top navigation
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
