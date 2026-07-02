import { useState, useRef, useEffect, useMemo } from "react";
import { REGIONAL_THEMES } from "@/lib/themeLocale";
import { getThemeForSubRegion } from "@/lib/themeLocale";
import { PALETTES } from "@/lib/palette";
import { loadLocationProfilesAsync, type LocationProfile } from "@/lib/systemData";

export interface PlanningDestination {
  locationName: string;
  paletteId: string;
  regionLabel: string;
  regionCode: string;
  expiresAt?: string | null;
}

interface PlanningDestinationPickerProps {
  current: PlanningDestination | null;
  setupName: string;
  setupLocationName: string | null;
  color: string;
  onSave: (dest: PlanningDestination | null) => void;
  onClose: () => void;
}

// Group themes for the picker
const THEME_GROUPS = Array.from(
  REGIONAL_THEMES.reduce((acc, t) => {
    if (!acc.has(t.group)) acc.set(t.group, []);
    acc.get(t.group)!.push(t);
    return acc;
  }, new Map<string, typeof REGIONAL_THEMES>())
);

// ── Smart AU city → state mapping ────────────────────────────────────────────
const AU_CITY_STATE: Record<string, string> = {
  // QLD
  brisbane: "QLD", "gold coast": "QLD", "sunshine coast": "QLD", cairns: "QLD",
  townsville: "QLD", toowoomba: "QLD", mackay: "QLD", rockhampton: "QLD",
  bundaberg: "QLD", hervey: "QLD", whitsunday: "QLD", daintree: "QLD",
  "cape york": "QLD", "port douglas": "QLD",
  // NSW
  sydney: "NSW", newcastle: "NSW", wollongong: "NSW", "central coast": "NSW",
  coffs: "NSW", "port macquarie": "NSW", tamworth: "NSW", albury: "NSW",
  wagga: "NSW", byron: "NSW", "blue mountains": "NSW",
  // VIC
  melbourne: "VIC", geelong: "VIC", ballarat: "VIC", bendigo: "VIC",
  shepparton: "VIC", warrnambool: "VIC", mildura: "VIC", "great ocean": "VIC",
  dandenong: "VIC", "high country": "VIC", bright: "VIC",
  // WA
  perth: "WA", fremantle: "WA", bunbury: "WA", geraldton: "WA",
  broome: "WA", "port hedland": "WA", karratha: "WA", albany: "WA",
  esperance: "WA", kalgoorlie: "WA", pilbara: "WA", kimberley: "WA",
  exmouth: "WA", ningaloo: "WA",
  // SA
  adelaide: "SA", "mount gambier": "SA", whyalla: "SA", "port augusta": "SA",
  "port lincoln": "SA", barossa: "SA", flinders: "SA", coorong: "SA",
  "kangaroo island": "SA", "eyre peninsula": "SA",
  // TAS
  hobart: "TAS", launceston: "TAS", devonport: "TAS", burnie: "TAS",
  // NT
  darwin: "NT", "alice springs": "NT", katherine: "NT", uluru: "NT",
  // ACT
  canberra: "ACT",
};

const AU_STATE_THEME_LABEL: Record<string, string> = {
  QLD: "Tropical North",
  NSW: "Pacific Coast",
  ACT: "Pacific Coast",
  VIC: "Temperate South",
  TAS: "Temperate South",
  WA: "Red Earth & Indian Ocean",
  SA: "Flinders & Barossa",
  NT: "Pure Outback",
};

/** Detect AU state from a free-text location string */
function detectAuState(text: string): string | null {
  const lower = text.toLowerCase().trim();
  if (!lower) return null;

  // 1. Explicit state code in text (e.g. "Brisbane, QLD")
  const stateMatch = text.match(/\b(NSW|VIC|QLD|WA|SA|TAS|NT|ACT)\b/i);
  if (stateMatch) return stateMatch[1].toUpperCase();

  // 2. Known city name
  for (const [city, state] of Object.entries(AU_CITY_STATE)) {
    if (lower.includes(city)) return state;
  }

  // 3. "Australia" in text but no state → no suggestion
  return null;
}

export default function PlanningDestinationPicker({
  current,
  setupName,
  setupLocationName,
  color,
  onSave,
  onClose,
}: PlanningDestinationPickerProps) {
  const [locationName, setLocationName] = useState(current?.locationName ?? "");
  const [selectedPaletteId, setSelectedPaletteId] = useState(current?.paletteId ?? "");
  const [expiresAt, setExpiresAt] = useState(current?.expiresAt ?? "");
  const [step, setStep] = useState<"location" | "theme">("location");
  const [themeSearch, setThemeSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const [savedProfiles, setSavedProfiles] = useState<LocationProfile[]>([]);

  useEffect(() => {
    if (step === "location") inputRef.current?.focus();
  }, [step]);

  useEffect(() => {
    loadLocationProfilesAsync().then(setSavedProfiles).catch(() => {});
  }, []);

  // ── Smart AU suggestion ───────────────────────────────────────────────────
  const auSuggestion = useMemo(() => {
    const state = detectAuState(locationName);
    if (!state) return null;
    const themeResult = getThemeForSubRegion(state, "AU");
    if (!themeResult) return null;
    const theme = REGIONAL_THEMES.find((t) => t.paletteId === themeResult.paletteId);
    if (!theme) return null;
    return { state, theme, paletteId: themeResult.paletteId };
  }, [locationName]);

  const selectedTheme = REGIONAL_THEMES.find((t) => t.paletteId === selectedPaletteId);

  const handleSave = () => {
    if (!locationName.trim() || !selectedPaletteId) return;
    const theme = REGIONAL_THEMES.find((t) => t.paletteId === selectedPaletteId);
    onSave({
      locationName: locationName.trim(),
      paletteId: selectedPaletteId,
      regionLabel: theme?.region ?? selectedPaletteId,
      regionCode: theme?.regionCode ?? "GLOBAL",
      expiresAt: expiresAt || null,
    });
  };

  const handleClear = () => {
    onSave(null);
  };

  // Apply AU suggestion and jump to theme step
  function applyAuSuggestion() {
    if (!auSuggestion) return;
    setSelectedPaletteId(auSuggestion.paletteId);
    setStep("theme");
  }

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-[#141414] border border-white/10 rounded-2xl w-full max-w-lg overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-white/8 flex-shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Planning Destination</h2>
              <p className="text-xs text-white/35 mt-0.5 leading-relaxed">
                Set a temporary destination for <span className="text-white/60">{setupName}</span> — theme and hero slides will shift to match. Your setup data stays unchanged.
              </p>
            </div>
            <button onClick={onClose} className="text-white/30 hover:text-white/60 transition-colors cursor-pointer flex-shrink-0 mt-0.5">
              <i className="ri-close-line text-lg" />
            </button>
          </div>

          {/* Step tabs */}
          <div className="flex gap-1 mt-4 bg-white/5 rounded-xl p-1">
            <button
              onClick={() => { setStep("location"); setThemeSearch(""); }}
              className="flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer"
              style={step === "location"
                ? { backgroundColor: color, color: "#fff" }
                : { color: "rgba(255,255,255,0.4)" }
              }
            >
              1. Where to?
            </button>
            <button
              onClick={() => { if (locationName.trim()) setStep("theme"); }}
              className="flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer"
              style={step === "theme"
                ? { backgroundColor: color, color: "#fff" }
                : locationName.trim()
                ? { color: "rgba(255,255,255,0.5)" }
                : { color: "rgba(255,255,255,0.2)", cursor: "not-allowed" }
              }
            >
              2. Pick Theme
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-6 py-5">
          {step === "location" ? (
            <div className="flex flex-col gap-5">
              {/* Location name input */}
              <div>
                <label className="block text-xs font-semibold text-white/40 mb-2 uppercase tracking-wider">
                  Destination name
                </label>
                <input
                  ref={inputRef}
                  type="text"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  placeholder="e.g. Brisbane, QLD"
                  className="w-full bg-[#111] border border-white/12 rounded-xl px-4 py-3 text-sm text-white placeholder-white/20 outline-none focus:border-white/30 transition-colors"
                  onKeyDown={(e) => { if (e.key === "Enter" && locationName.trim()) setStep("theme"); }}
                />
                <p className="text-[10px] text-white/25 mt-1.5">
                  This is just a label — it won&apos;t change your setup&apos;s home location ({setupLocationName ?? "not set"})
                </p>
              </div>

              {/* ── Smart AU suggestion banner ── */}
              {auSuggestion && (
                <div
                  className="flex items-center gap-3 px-4 py-3 rounded-xl border"
                  style={{ background: "rgba(255,255,255,0.04)", borderColor: `${color}35` }}
                >
                  <span className="text-xl flex-shrink-0">🇦🇺</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-white/80">
                      Looks like {AU_STATE_THEME_LABEL[auSuggestion.state] ? `${auSuggestion.state} — ` : ""}<span style={{ color }}>{auSuggestion.theme.label}</span> theme?
                    </p>
                    <p className="text-[10px] text-white/35 mt-0.5 truncate">{auSuggestion.theme.tagline}</p>
                  </div>
                  <button
                    onClick={applyAuSuggestion}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
                    style={{ backgroundColor: color }}
                  >
                    Use this
                    <i className="ri-arrow-right-line text-xs" />
                  </button>
                </div>
              )}

              {/* Optional expiry */}
              <div>
                <label className="block text-xs font-semibold text-white/40 mb-2 uppercase tracking-wider">
                  Auto-revert date <span className="text-white/20 normal-case font-normal">(optional)</span>
                </label>
                <input
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  min={new Date().toISOString().split("T")[0]}
                  className="w-full bg-[#111] border border-white/12 rounded-xl px-4 py-3 text-sm text-white/70 outline-none focus:border-white/30 transition-colors"
                  style={{ colorScheme: "dark" }}
                />
                <p className="text-[10px] text-white/25 mt-1.5">
                  Leave blank to keep this destination until you manually clear it
                </p>
              </div>

              {/* Saved location profiles quick-pick */}
              {savedProfiles.length > 0 && (
                <div className="rounded-xl border border-white/6 bg-white/2 p-4">
                  <p className="text-[10px] font-bold text-white/30 uppercase tracking-wider mb-3">Your saved locations</p>
                  <div className="flex flex-col gap-1.5">
                    {savedProfiles.slice(0, 6).map((profile) => {
                      const displayName = profile.locationName
                        ? profile.locationName.split(",").slice(0, 2).join(",").trim()
                        : profile.name;
                      return (
                        <button
                          key={profile.id}
                          onClick={() => setLocationName(displayName)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-white/6 hover:border-white/15 hover:bg-white/4 transition-all cursor-pointer text-left"
                        >
                          <i className="ri-map-pin-line text-xs text-white/30" />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-white/60 truncate">{displayName}</p>
                            {profile.avgSunHours && (
                              <p className="text-[9px] text-white/25">{profile.avgSunHours}h/day sun</p>
                            )}
                          </div>
                          {locationName === displayName && (
                            <i className="ri-check-line text-xs flex-shrink-0" style={{ color }} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Scenario examples */}
              <div className="rounded-xl border border-white/6 bg-white/2 p-4">
                <p className="text-[10px] font-bold text-white/30 uppercase tracking-wider mb-3">Common scenarios</p>
                <div className="flex flex-col gap-2">
                  {[
                    { label: "Boat trip to Brisbane", icon: "ri-ship-line", example: "Brisbane, QLD" },
                    { label: "Cabin trip to Bright", icon: "ri-home-3-line", example: "Bright, VIC" },
                    { label: "Van trip to the Med", icon: "ri-car-line", example: "Mediterranean Coast" },
                  ].map((s) => (
                    <button
                      key={s.label}
                      onClick={() => setLocationName(s.example)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-white/6 hover:border-white/15 hover:bg-white/4 transition-all cursor-pointer text-left"
                    >
                      <i className={`${s.icon} text-xs text-white/30`} />
                      <div>
                        <p className="text-xs text-white/50">{s.label}</p>
                        <p className="text-[10px] text-white/25">{s.example}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <p className="text-xs text-white/40">
                Pick the theme that best matches <span className="text-white/70">{locationName}</span>. This changes the hero slides and colour palette while you&apos;re planning this trip.
              </p>

              {/* AU suggestion in theme step too */}
              {auSuggestion && !selectedPaletteId && (
                <div
                  className="flex items-center gap-3 px-4 py-3 rounded-xl border cursor-pointer"
                  style={{ background: `${color}10`, borderColor: `${color}35` }}
                  onClick={() => setSelectedPaletteId(auSuggestion.paletteId)}
                >
                  <span className="text-xl flex-shrink-0">🇦🇺</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold" style={{ color }}>Suggested: {auSuggestion.theme.label}</p>
                    <p className="text-[10px] text-white/35 truncate">{auSuggestion.theme.tagline}</p>
                  </div>
                  <i className="ri-arrow-right-line text-xs flex-shrink-0" style={{ color }} />
                </div>
              )}

              {/* Selected preview */}
              {selectedTheme && (() => {
                const pal = PALETTES.find((p) => p.id === selectedTheme.paletteId);
                return (
                  <div
                    className="flex items-center gap-3 px-4 py-3 rounded-xl border"
                    style={{ backgroundColor: `${color}12`, borderColor: `${color}35` }}
                  >
                    <span className="text-xl">{selectedTheme.flag}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-white">{selectedTheme.label}</p>
                      <p className="text-[10px] text-white/40">{selectedTheme.tagline}</p>
                    </div>
                    {pal && (
                      <div className="flex items-center gap-0.5 flex-shrink-0">
                        <div className="w-3 h-3 rounded-full" style={{ background: pal.learn }} />
                        <div className="w-3 h-3 rounded-full" style={{ background: pal.build }} />
                        <div className="w-3 h-3 rounded-full" style={{ background: pal.connect }} />
                      </div>
                    )}
                    <i className="ri-checkbox-circle-fill text-sm flex-shrink-0" style={{ color }} />
                  </div>
                );
              })()}

              {/* Theme search */}
              <div className="relative">
                <div className="w-4 h-4 flex items-center justify-center absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <i className="ri-search-line text-white/30 text-xs" />
                </div>
                <input
                  type="text"
                  value={themeSearch}
                  onChange={(e) => setThemeSearch(e.target.value)}
                  placeholder="Search themes... e.g. Mediterranean, Nordic"
                  className="w-full bg-[#111] border border-white/12 rounded-xl pl-8 pr-8 py-2.5 text-xs text-white placeholder-white/20 outline-none focus:border-white/30 transition-colors"
                />
                {themeSearch && (
                  <button
                    onClick={() => setThemeSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center cursor-pointer"
                  >
                    <i className="ri-close-line text-white/30 text-xs" />
                  </button>
                )}
              </div>

              {/* Theme groups */}
              {(() => {
                const searchLower = themeSearch.toLowerCase().trim();
                const filteredGroups = THEME_GROUPS.map(([group, themes]) => {
                  const filtered = searchLower
                    ? themes.filter((t) =>
                        t.label.toLowerCase().includes(searchLower) ||
                        t.region.toLowerCase().includes(searchLower) ||
                        t.tagline.toLowerCase().includes(searchLower) ||
                        group.toLowerCase().includes(searchLower)
                      )
                    : themes;
                  return [group, filtered] as [string, typeof themes];
                }).filter(([, themes]) => themes.length > 0);

                if (filteredGroups.length === 0) {
                  return (
                    <div className="text-center py-6">
                      <p className="text-xs text-white/30">No themes match &quot;{themeSearch}&quot;</p>
                      <button onClick={() => setThemeSearch("")} className="text-[10px] mt-1 cursor-pointer" style={{ color }}>Clear search</button>
                    </div>
                  );
                }

                return filteredGroups.map(([group, themes]) => (
                  <div key={group}>
                    <p className="text-[10px] font-bold text-white/25 uppercase tracking-wider mb-2">{group}</p>
                    <div className="flex flex-col gap-1">
                      {themes.map((theme) => {
                        const isSelected = theme.paletteId === selectedPaletteId;
                        const pal = PALETTES.find((p) => p.id === theme.paletteId);
                        return (
                          <button
                            key={theme.id}
                            onClick={() => setSelectedPaletteId(theme.paletteId)}
                            className="flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all cursor-pointer text-left"
                            style={isSelected
                              ? { backgroundColor: `${color}12`, borderColor: `${color}35` }
                              : { backgroundColor: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.06)" }
                            }
                          >
                            <span className="text-base flex-shrink-0">{theme.flag}</span>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-white/80">{theme.label}</p>
                              <p className="text-[10px] text-white/30 truncate">{theme.tagline}</p>
                            </div>
                            {pal && (
                              <div className="flex items-center gap-0.5 flex-shrink-0">
                                <div className="w-2.5 h-2.5 rounded-full" style={{ background: pal.learn }} />
                                <div className="w-2.5 h-2.5 rounded-full" style={{ background: pal.build }} />
                                <div className="w-2.5 h-2.5 rounded-full" style={{ background: pal.connect }} />
                              </div>
                            )}
                            {isSelected && (
                              <i className="ri-check-line text-xs flex-shrink-0" style={{ color }} />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ));
              })()}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/8 flex gap-3 flex-shrink-0">
          {current && (
            <button
              onClick={handleClear}
              className="px-4 py-2.5 rounded-xl border border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)] text-xs font-semibold text-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] transition-all cursor-pointer whitespace-nowrap"
            >
              Clear destination
            </button>
          )}
          <div className="flex-1" />
          {step === "location" ? (
            <button
              onClick={() => { if (locationName.trim()) setStep("theme"); }}
              disabled={!locationName.trim()}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ backgroundColor: color }}
            >
              Next — Pick Theme
            </button>
          ) : (
            <>
              <button
                onClick={() => { setStep("location"); setThemeSearch(""); }}
                className="px-4 py-2.5 rounded-xl border border-white/10 text-xs font-semibold text-white/40 hover:text-white/70 transition-all cursor-pointer whitespace-nowrap"
              >
                Back
              </button>
              <button
                onClick={handleSave}
                disabled={!locationName.trim() || !selectedPaletteId}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ backgroundColor: color }}
              >
                Set destination
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
