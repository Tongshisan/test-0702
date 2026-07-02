import { useState, useEffect, useRef, useMemo } from "react";
import ChargingSelector from "@/components/setup/ChargingSelector";
import NameSuggester from "@/components/feature/NameSuggester";
import {
  LocationProfile, OffGridSystem, SYSTEM_TYPE_META,
  generateId, suggestLocationProfileNames,
} from "@/lib/systemData";
import { SETUPS } from "@/components/setup/data";
import { fetchSolarProfile, getWorstMonthInSeasons, SolarProfile } from "@/lib/solarApi";
import { supabase } from "@/lib/supabase";
import { ShadeRiskLevel } from "@/components/setup/ShadeRiskSelector";
import UnifiedLocationPicker from "@/components/feature/UnifiedLocationPicker";
import type { LocationResult } from "@/components/feature/UnifiedLocationPicker";
import { readLastManualLocation } from "@/hooks/useCurrentLocation";
import RegionalThemeConsentBanner, { getSuggestedPaletteForLocation, shouldPromptThemeChange } from "@/components/feature/RegionalThemeConsentBanner";

// ─── Types ────────────────────────────────────────────────────────────────────
interface SmartDefaults {
  tilt: number;
  seasons: string[];
  autonomyDays: number;
  shadeRisk: "low" | "medium" | "high";
  explanation: string;
  tiltExplanation?: string;
  seasonExplanation?: string;
  autonomyExplanation?: string;
}

interface SanityIssue {
  type: "warning" | "tip";
  title: string;
  detail: string;
  suggestion: string;
}

interface SanityResult {
  hasIssues: boolean;
  issues: SanityIssue[];
  overallMessage: string;
}

interface ImpactResult {
  hasImpact: boolean;
  summary: string | null;
  sizeDirection: "larger" | "smaller" | "unchanged";
  keyChange: string;
}

interface Props {
  system: OffGridSystem;
  existing: LocationProfile | null;
  existingNames: string[];
  onSave: (profile: LocationProfile, makeActive?: boolean) => void;
  onCancel: () => void;
}

// ─── Season metadata ──────────────────────────────────────────────────────────
const SEASON_COLORS: Record<string, string> = {
  summer: "var(--color-season-summer)", autumn: "var(--color-season-autumn)", winter: "var(--color-season-winter)", spring: "var(--color-season-spring)",
};
const SEASON_ICONS: Record<string, string> = {
  summer: "ri-sun-fill", autumn: "ri-leaf-line", winter: "ri-snowy-line", spring: "ri-plant-line",
};
const SHADE_OPTIONS: { id: ShadeRiskLevel; label: string; icon: string; desc: string }[] = [
  { id: "none", label: "No shade", icon: "ri-sun-fill", desc: "Full sun all day" },
  { id: "low", label: "Low", icon: "ri-sun-line", desc: "Morning/evening only" },
  { id: "medium", label: "Medium", icon: "ri-cloud-line", desc: "Partial during peaks" },
  { id: "high", label: "Heavy", icon: "ri-cloud-fill", desc: "Significant obstruction" },
];

// ─── Main component ───────────────────────────────────────────────────────────
export default function LocationDrawer({ system, existing, existingNames, onSave, onCancel }: Props) {
  const meta = SYSTEM_TYPE_META[system.type];
  const setupDef = SETUPS.find((s) => s.id === system.type) ?? SETUPS[0];
  const color = meta.color;

  // Read most recent manual location for quick-pick
  const lastManualLocation = readLastManualLocation();

  // Form state
  const [name, setName] = useState(existing?.name ?? "");
  const [location, setLocation] = useState<LocationResult | null>(
    existing?.locationName
      ? { name: existing.locationName, lat: existing.lat ?? 0, lon: existing.lon ?? 0, country: existing.country ?? undefined }
      : null
  );
  const [selectedSeasons, setSelectedSeasons] = useState<string[]>(existing?.selectedSeasons ?? []);
  const [tilt, setTilt] = useState(existing?.tilt ?? setupDef.defaultTilt);
  const [roofDirection, setRoofDirection] = useState(existing?.roofDirection ?? setupDef.defaultRoofDirection);
  const [shadeRisk, setShadeRisk] = useState<ShadeRiskLevel>(existing?.shadeRisk ?? "medium");
  const [selectedMount, setSelectedMount] = useState(existing?.selectedMount ?? setupDef.defaultMount);
  const [selectedCharging, setSelectedCharging] = useState<string[]>(
    existing?.selectedCharging ?? setupDef.chargingOptions.filter((c) => c.common).map((c) => c.id)
  );
  const [autonomyDays, setAutonomyDays] = useState(existing?.autonomyDays ?? 2);

  // Make active toggle (create flow only)
  const [makeActive, setMakeActive] = useState(false);
  // Post-save theme consent
  const [showThemeConsent, setShowThemeConsent] = useState(false);
  const [themeSuggestionId, setThemeSuggestionId] = useState<string | null>(null);
  const [themeRegionLabel, setThemeRegionLabel] = useState<string>("");

  // Solar data
  const [solarProfile, setSolarProfile] = useState<SolarProfile | null>(null);
  const [solarLoading, setSolarLoading] = useState(false);

  // Claude state
  const [smartDefaults, setSmartDefaults] = useState<SmartDefaults | null>(null);
  const [smartDefaultsLoading, setSmartDefaultsLoading] = useState(false);
  const [smartDefaultsApplied, setSmartDefaultsApplied] = useState(false);
  const [showSmartDefaults, setShowSmartDefaults] = useState(false);
  const [sanityResult, setSanityResult] = useState<SanityResult | null>(null);
  const [sanityLoading, setSanityLoading] = useState(false);
  const [impactResult, setImpactResult] = useState<ImpactResult | null>(null);
  const [impactLoading, setImpactLoading] = useState(false);

  // Advanced toggle
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Misc
  const [saveError, setSaveError] = useState<string | null>(null);

  // ─── Solar fetch ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!location?.lat || !location?.lon) { setSolarProfile(null); return; }
    let cancelled = false;
    setSolarLoading(true);
    fetchSolarProfile(location.lat, location.lon, tilt, roofDirection)
      .then((p) => { if (!cancelled) { setSolarProfile(p); setSolarLoading(false); } })
      .catch(() => { if (!cancelled) setSolarLoading(false); });
    return () => { cancelled = true; };
  }, [location?.lat, location?.lon, tilt, roofDirection]);

  // ─── Edit impact (debounced) ──────────────────────────────────────────────
  useEffect(() => {
    if (!existing) return;
    const changed =
      existing.tilt !== tilt ||
      JSON.stringify([...(existing.selectedSeasons ?? [])].sort()) !== JSON.stringify([...selectedSeasons].sort()) ||
      existing.autonomyDays !== autonomyDays ||
      existing.shadeRisk !== shadeRisk;
    if (!changed) { setImpactResult(null); return; }
    const timer = setTimeout(async () => {
      setImpactLoading(true);
      try {
        const worstMonth = solarProfile && selectedSeasons.length > 0 ? getWorstMonthInSeasons(solarProfile, selectedSeasons) : null;
        const res = await supabase.functions.invoke("location-smart-defaults", {
          body: {
            mode: "impact",
            existingProfile: existing,
            updatedProfile: { ...existing, tilt, selectedSeasons, autonomyDays, shadeRisk, avgSunHours: worstMonth?.psh ?? existing.avgSunHours },
            systemType: system.type,
            systemName: system.name,
          },
        });
        if (res.data && !res.error) setImpactResult(res.data as ImpactResult);
      } catch { /* silent */ }
      setImpactLoading(false);
    }, 1500);
    return () => clearTimeout(timer);
  }, [tilt, selectedSeasons, autonomyDays, shadeRisk, existing, solarProfile, system]);



  const worstMonth = solarProfile && selectedSeasons.length > 0 ? getWorstMonthInSeasons(solarProfile, selectedSeasons) : null;
  const avgSunHours = worstMonth?.psh ?? null;

const seasonPsh = useMemo(() => {
  if (!solarProfile) return {};
  const result: Record<string, number> = {};
  for (const s of ["summer", "autumn", "winter", "spring"]) {
    const worst = getWorstMonthInSeasons(solarProfile, [s]);
    if (worst) result[s] = worst.psh;
  }
  return result;
}, [solarProfile]);

  const suggestions2 = suggestLocationProfileNames(location?.name ?? "", location?.country ?? null, selectedSeasons, existingNames);

  // ─── Location selected → trigger theme + Claude ───────────────────────────
  function handleLocationChange(result: LocationResult) {
    if (!result.name) {
      setLocation(null); setSmartDefaults(null); setShowSmartDefaults(false);
      return;
    }
    setLocation(result);

    // Fire Claude smart defaults (no theme preview — theme only on activation)
    if (!existing || existing.locationName !== result.name) {
      setSmartDefaultsLoading(true);
      setShowSmartDefaults(false);
      setSmartDefaultsApplied(false);
      supabase.functions.invoke("location-smart-defaults", {
        body: { mode: "defaults", locationName: result.name, lat: result.lat, lon: result.lon, country: result.country, systemType: system.type },
      }).then((res) => {
        if (res.data && !res.error) {
          setSmartDefaults(res.data as SmartDefaults);
          setShowSmartDefaults(true);
        }
        setSmartDefaultsLoading(false);
      }).catch(() => { setSmartDefaultsLoading(false); });
    }
  }

  function applySmartDefaults() {
    if (!smartDefaults) return;
    setTilt(smartDefaults.tilt);
    setSelectedSeasons(smartDefaults.seasons);
    setAutonomyDays(smartDefaults.autonomyDays);
    setShadeRisk(smartDefaults.shadeRisk as ShadeRiskLevel);
    setSmartDefaultsApplied(true);
    setShowSmartDefaults(false);
  }

  async function handleSave() {
    setSaveError(null);
    if (!location?.lat || !location?.lon) { setSaveError("Pick a location first."); return; }
    if (selectedSeasons.length === 0) { setSaveError("Select at least one season."); return; }
    setSanityLoading(true);
    try {
      const res = await supabase.functions.invoke("location-smart-defaults", {
        body: {
          mode: "sanity",
          updatedProfile: { locationName: location.name, lat: location.lat, lon: location.lon, country: location.country, tilt, selectedSeasons, autonomyDays, shadeRisk, selectedMount, selectedCharging, avgSunHours },
          systemType: system.type, systemName: system.name,
        },
      });
      if (res.data && !res.error) {
        const result = res.data as SanityResult;
        if (result.hasIssues && result.issues.length > 0) { setSanityResult(result); setSanityLoading(false); return; }
      }
    } catch { /* proceed */ }
    setSanityLoading(false);
    doSave();
  }

  function doSave() {
    const now = new Date().toISOString();
    const profile: LocationProfile = {
      id: existing?.id ?? generateId("loc"),
      systemId: system.id,
      name: name.trim() || suggestions2[0] || "Location Profile",
      locationName: location?.name ?? "",
      lat: location?.lat ?? null,
      lon: location?.lon ?? null,
      country: location?.country ?? null,
      selectedSeasons,
      avgSunHours,
      tilt,
      roofDirection,
      shadeRisk,
      selectedMount,
      selectedCharging,
      installationZones: existing?.installationZones ?? [],
      autonomyDays,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    // Pass makeActive for new locations
    onSave(profile, !existing ? makeActive : undefined);

    // Post-save: if activating, check for theme change
    const shouldCheckTheme = !existing ? makeActive : false;
    if (shouldCheckTheme && location?.country) {
      const suggestion = getSuggestedPaletteForLocation(location.country, location.name, location.state);
      if (suggestion && shouldPromptThemeChange(suggestion.paletteId)) {
        setThemeSuggestionId(suggestion.paletteId);
        setThemeRegionLabel(suggestion.regionLabel);
        setShowThemeConsent(true);
        return; // Stay open for theme consent
      }
    }
  }

  function handleCancel() {
    onCancel();
  }

  const handleThemeResolved = () => {
    setShowThemeConsent(false);
    setThemeSuggestionId(null);
    onCancel();
  };

  const toggleSeason = (id: string) => {
    setSelectedSeasons((prev) => prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]);
  };

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b flex-shrink-0" style={{ borderColor: "var(--color-surface-border)" }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${color}15` }}>
            <i className="ri-map-pin-line text-sm" style={{ color }} />
          </div>
          <div>
            <h2 className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
              {existing ? "Edit Location" : "Add a Location"}
            </h2>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{system.name} · {meta.label}</p>
          </div>
        </div>
        <button onClick={handleCancel} className="w-8 h-8 flex items-center justify-center rounded-xl border cursor-pointer" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>
          <i className="ri-close-line text-sm" />
        </button>
      </div>

      {/* Edit impact banner (only in edit mode) */}
      {existing && (impactLoading || impactResult?.hasImpact) && (
        <div className="mx-5 mt-3 flex items-start gap-2.5 px-3 py-2.5 rounded-xl border text-xs flex-shrink-0"
          style={{
            background: impactResult?.sizeDirection === "larger" ? "color-mix(in srgb, var(--color-warning) 6%, transparent)" : "color-mix(in srgb, var(--color-primary) 6%, transparent)",
            borderColor: impactResult?.sizeDirection === "larger" ? "color-mix(in srgb, var(--color-warning) 30%, transparent)" : "color-mix(in srgb, var(--color-primary) 30%, transparent)",
          }}>
          {impactLoading
            ? <><div className="w-3.5 h-3.5 rounded-full animate-spin flex-shrink-0 mt-0.5" style={{ border: "2px solid var(--color-surface-border)", borderTopColor: "var(--color-primary)" }} /><span style={{ color: "var(--color-ink-muted)" }}>Checking impact of your changes...</span></>
            : <><i className="ri-ai-generate text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-primary)" }} /><div><p className="font-semibold" style={{ color: "var(--color-ink)" }}>Impact of your changes</p><p className="mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{impactResult?.summary}</p></div></>
          }
        </div>
      )}

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto">
        <div className="px-5 py-5 flex flex-col gap-6">

          {/* ── STEP 1: WHERE ARE YOU GOING? ─────────────────────── */}
          <ConversationStep
            number={1}
            question="Where are you going?"
            color={color}
            complete={!!location}
          >
            {/* Search box */}
            <div className="relative">
              {/* Quick-pick: most recent manual location */}
              {lastManualLocation && !location && (
                <div className="mb-2">
                  <p className="text-[9px] font-bold uppercase tracking-widest mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                    Recent travel location
                  </p>
                  <button
                    onClick={() => {
                      handleLocationChange({
                        name: lastManualLocation.name,
                        lat: lastManualLocation.lat,
                        lon: lastManualLocation.lon,
                        country: lastManualLocation.country ?? undefined,
                      });
                    }}
                    className="flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl text-left cursor-pointer transition-all border"
                    style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}
                  >
                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
                      <i className="ri-roadster-line text-xs" style={{ color: "var(--color-warning)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>
                        {lastManualLocation.name}
                      </p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                        From your last check-in
                      </p>
                    </div>
                    <i className="ri-arrow-right-line text-xs flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                  </button>
                </div>
              )}
              <UnifiedLocationPicker
                mode="full"
                value={location ? { name: location.name, lat: location.lat, lon: location.lon, country: location.country } : null}
                onSelect={(result: LocationResult) => {
                  handleLocationChange({ name: result.name, lat: result.lat, lon: result.lon, country: result.country });
                }}
                onClear={() => {
                  handleLocationChange({ name: "", lat: 0, lon: 0 });
                }}
                placeholder="Search city, region, postcode..."
                accentColor={color}
                showTypeLabels={true}
                showGPS={true}
              />
            </div>

            {/* Confirmed location chip */}
            {location && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl border mt-1" style={{ background: `${color}08`, borderColor: `${color}30` }}>
                <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: `${color}20` }}>
                  <i className="ri-map-pin-fill text-xs" style={{ color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>{location.name}</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{location.lat.toFixed(2)}°, {location.lon.toFixed(2)}°</p>
                </div>
                {solarLoading && <i className="ri-loader-4-line animate-spin text-xs flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />}
                {!solarLoading && avgSunHours && (
                  <span className="text-[10px] font-bold px-2 py-1 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                    {avgSunHours}h/day
                  </span>
                )}
              </div>
            )}
          </ConversationStep>

          {/* ── CLAUDE SMART DEFAULTS (fires after location) ──────── */}
          {location && (smartDefaultsLoading || showSmartDefaults) && (
            <ClaudeDefaultsCard
              loading={smartDefaultsLoading}
              defaults={smartDefaults}
              locationName={location.name.split(",")[0]}
              color={color}
              applied={smartDefaultsApplied}
              onApply={applySmartDefaults}
              onDismiss={() => setShowSmartDefaults(false)}
            />
          )}

          {/* Applied confirmation */}
          {smartDefaultsApplied && !showSmartDefaults && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 30%, transparent)", color: "var(--color-success)" }}>
              <i className="ri-magic-line text-sm" />
              AI settings applied — review and adjust below if needed
            </div>
          )}

          {/* ── STEP 2: WHEN DO YOU USE IT? (Seasons) ───────────── */}
          <ConversationStep
            number={2}
            question="When do you use it?"
            hint="Select every season you visit this location"
            color={color}
            complete={selectedSeasons.length > 0}
          >
            <div className="grid grid-cols-2 gap-2">
              {(["summer", "autumn", "winter", "spring"] as const).map((id) => {
                const isSelected = selectedSeasons.includes(id);
                const sc = SEASON_COLORS[id];
                const icon = SEASON_ICONS[id];
                const label = id.charAt(0).toUpperCase() + id.slice(1);
                return (
                  <button key={id} onClick={() => toggleSeason(id)}
                    className="flex items-center gap-2.5 p-3 rounded-xl border transition-all cursor-pointer text-left"
                    style={isSelected
                      ? { background: `${sc}12`, borderColor: `${sc}45` }
                      : { background: "var(--color-card)", borderColor: "var(--color-surface-border)" }
                    }>
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${sc}18` }}>
                      <i className={`${icon} text-sm`} style={{ color: sc }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold" style={{ color: isSelected ? sc : "var(--color-ink)" }}>{label}</p>
                      {Object.keys(seasonPsh).length > 0 && seasonPsh[id] != null && (
                        <p className="text-[10px] font-semibold" style={{ color: isSelected ? sc : "var(--color-ink-faint)" }}>
                          {seasonPsh[id].toFixed(1)}h PSH
                        </p>
                      )}
                    </div>
                    <div className="w-4 h-4 flex items-center justify-center rounded-full border flex-shrink-0 transition-all"
                      style={isSelected ? { background: sc, borderColor: sc } : { borderColor: "var(--color-surface-border)" }}>
                      {isSelected && <i className="ri-check-line text-white text-[9px]" />}
                    </div>
                  </button>
                );
              })}
            </div>
            {selectedSeasons.length === 0 && (
              <p className="text-xs mt-1" style={{ color: "var(--color-ink-faint)" }}>Pick the seasons you use this setup in — this drives which worst-case sun hours we use for sizing.</p>
            )}
          </ConversationStep>

          {/* ── STEP 3: WHAT'S THE SHADE SITUATION? ─────────────── */}
          <ConversationStep
            number={3}
            question="What&apos;s the shade situation?"
            hint="How much shade do your panels get during peak sun hours?"
            color={color}
            complete={true}
          >
            <div className="grid grid-cols-2 gap-2">
              {SHADE_OPTIONS.map((opt) => {
                const isSelected = shadeRisk === opt.id;
                return (
                  <button key={opt.id} onClick={() => setShadeRisk(opt.id)}
                    className="flex items-start gap-2.5 p-3 rounded-xl border transition-all cursor-pointer text-left"
                    style={isSelected
                      ? { background: `${color}12`, borderColor: `${color}45` }
                      : { background: "var(--color-card)", borderColor: "var(--color-surface-border)" }
                    }>
                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: isSelected ? `${color}20` : "var(--color-surface-alt)" }}>
                      <i className={`${opt.icon} text-sm`} style={{ color: isSelected ? color : "var(--color-ink-faint)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold" style={{ color: isSelected ? color : "var(--color-ink)" }}>{opt.label}</p>
                      <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>{opt.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </ConversationStep>

          {/* ── STEP 4: AUTONOMY ─────────────────────────────────── */}
          <ConversationStep
            number={4}
            question="How many cloudy days must you survive?"
            hint="Days of battery reserve without any solar input"
            color={color}
            complete={true}
          >
            <div className="flex items-center gap-3">
              <button onClick={() => setAutonomyDays(Math.max(1, autonomyDays - 1))}
                className="w-9 h-9 flex items-center justify-center rounded-xl border cursor-pointer flex-shrink-0"
                style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-card)" }}>
                <i className="ri-subtract-line" />
              </button>
              <div className="flex items-baseline gap-1.5 min-w-[80px] justify-center rounded-xl px-4 py-2.5 border" style={{ background: `${color}0a`, borderColor: `${color}30` }}>
                <span className="text-2xl font-extrabold" style={{ color }}>{autonomyDays}</span>
                <span className="text-sm font-semibold" style={{ color: "var(--color-ink-muted)" }}>{autonomyDays === 1 ? "day" : "days"}</span>
              </div>
              <button onClick={() => setAutonomyDays(Math.min(14, autonomyDays + 1))}
                className="w-9 h-9 flex items-center justify-center rounded-xl border cursor-pointer flex-shrink-0"
                style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-card)" }}>
                <i className="ri-add-line" />
              </button>
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3, 5].map((d) => (
                  <button key={d} onClick={() => setAutonomyDays(d)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap transition-all"
                    style={autonomyDays === d
                      ? { background: `${color}18`, borderColor: `${color}40`, color }
                      : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }
                    }>
                    {d}d
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs mt-1.5" style={{ color: "var(--color-ink-faint)" }}>
              {autonomyDays <= 1 && "Minimal — you need to charge or drive daily."}
              {autonomyDays === 2 && "Good for mobile setups with regular driving."}
              {autonomyDays === 3 && "Solid — covers a couple of overcast days comfortably."}
              {(autonomyDays === 4 || autonomyDays === 5) && "Good reserve for remote locations."}
              {autonomyDays >= 6 && "Extended autonomy — suited for very remote or winter use."}
            </p>
          </ConversationStep>

          {/* ── PROFILE NAME ─────────────────────────────────────── */}
          <ConversationStep
            number={5}
            question="Give it a name"
            hint="What will you call this location profile?"
            color={color}
            complete={name.length > 0}
          >
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={suggestions2[0] ?? "Location Profile"}
              className="w-full rounded-xl px-4 py-3 text-sm border outline-none"
              style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
            />
            <NameSuggester suggestions={suggestions2} onSelect={setName} label="Suggested names" />
          </ConversationStep>

          {/* ── ADVANCED (collapsed) ─────────────────────────────── */}
          <div className="border rounded-2xl overflow-hidden" style={{ borderColor: "var(--color-surface-border)" }}>
            <button
              onClick={() => setShowAdvanced((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3.5 cursor-pointer transition-colors"
              style={{ background: showAdvanced ? "var(--color-surface-subtle)" : "var(--color-surface)" }}
            >
              <div className="flex items-center gap-2">
                <i className="ri-settings-3-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
                <span className="text-sm font-semibold" style={{ color: "var(--color-ink-muted)" }}>Advanced settings</span>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-border)", color: "var(--color-ink-faint)" }}>Mount, charging</span>
              </div>
              {showAdvanced
                ? <i className="ri-arrow-up-s-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
                : <i className="ri-arrow-down-s-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
              }
            </button>

            {showAdvanced && (
              <div className="px-4 py-5 flex flex-col gap-6 border-t" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)" }}>
                {/* Mount type */}
                <div>
                  <label className="block text-xs font-semibold mb-3 uppercase tracking-wider" style={{ color: "var(--color-ink-muted)" }}>Panel Mount</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "elevated", label: "Elevated", icon: "ri-arrow-up-line", loss: "8–14%" },
                      { id: "bracket", label: "Bracket", icon: "ri-layout-top-line", loss: "12–18%" },
                      { id: "flush-bonded", label: "Flush", icon: "ri-subtract-line", loss: "15–25%" },
                    ].map((opt) => {
                      const isSel = selectedMount === opt.id;
                      return (
                        <button key={opt.id} onClick={() => setSelectedMount(opt.id)}
                          className="flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all cursor-pointer"
                          style={isSel ? { background: `${color}12`, borderColor: `${color}40` } : { background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: isSel ? `${color}22` : "var(--color-surface-alt)" }}>
                            <i className={`${opt.icon} text-sm`} style={{ color: isSel ? color : "var(--color-ink-muted)" }} />
                          </div>
                          <p className="text-xs font-bold" style={{ color: isSel ? color : "var(--color-ink)" }}>{opt.label}</p>
                          <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{opt.loss} loss</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Charging */}
                <div>
                  <label className="block text-xs font-semibold mb-3 uppercase tracking-wider" style={{ color: "var(--color-ink-muted)" }}>Charging Sources</label>
                  <ChargingSelector options={setupDef.chargingOptions} selected={selectedCharging} onChange={setSelectedCharging} color={color} />
                </div>
              </div>
            )}
          </div>

          {/* ── SANITY RESULTS ───────────────────────────────────── */}
          {sanityResult?.hasIssues && (
            <div className="rounded-2xl border overflow-hidden" style={{ borderColor: "color-mix(in srgb, var(--color-warning) 35%, transparent)", background: "color-mix(in srgb, var(--color-warning) 8%, transparent)" }}>
              <div className="px-4 py-3 border-b flex items-center gap-2" style={{ borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                <i className="ri-ai-generate text-sm" style={{ color: "var(--color-warning)" }} />
                <span className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>A few things to review before saving</span>
              </div>
              <div className="flex flex-col">
                {sanityResult.issues.map((issue, i) => (
                  <div key={i} className="px-4 py-3 border-b last:border-0" style={{ borderColor: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
                    <div className="flex items-start gap-2">
                      <i className={`${issue.type === "warning" ? "ri-alert-line" : "ri-lightbulb-line"} text-sm flex-shrink-0 mt-0.5`} style={{ color: issue.type === "warning" ? "var(--color-danger)" : "var(--color-warning)" }} />
                      <div>
                        <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{issue.title}</p>
                        <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{issue.detail}</p>
                        <p className="text-[11px] mt-1 italic" style={{ color: "var(--color-ink-muted)" }}>{issue.suggestion}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="px-4 py-3 flex items-center gap-2 border-t" style={{ borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                <button onClick={() => { doSave(); setSanityResult(null); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: color }}>
                  Save anyway
                </button>
                <button onClick={() => setSanityResult(null)}
                  className="text-xs cursor-pointer px-2 py-1.5 rounded-lg border whitespace-nowrap"
                  style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>
                  Go back
                </button>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Footer */}
      <div className="px-5 py-4 border-t flex flex-col gap-2.5 flex-shrink-0" style={{ borderColor: "var(--color-surface-border)" }}>
        {/* Make active toggle — create flow only */}
        {!existing && !showThemeConsent && (
          <div
            className="flex items-center justify-between py-2.5 px-3 rounded-xl border"
            style={{
              borderColor: makeActive ? `${color}40` : "var(--color-surface-border)",
              background: makeActive ? `${color}06` : "var(--color-surface)",
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: makeActive ? `${color}14` : "var(--color-surface-muted)" }}>
                <i className="ri-map-pin-time-line text-xs" style={{ color: makeActive ? color : "var(--color-ink-faint)" }} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold" style={{ color: makeActive ? color : "var(--color-ink)" }}>
                  Make this my active location
                </p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Off by default — enable to switch active context</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMakeActive((v) => !v)}
              className="relative flex-shrink-0 w-11 h-6 rounded-full cursor-pointer transition-all ml-3"
              style={{ background: makeActive ? color : "var(--color-surface-border)" }}
              role="switch"
              aria-checked={makeActive}
            >
              <span
                className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all duration-200"
                style={{ left: makeActive ? "calc(100% - 1.375rem)" : "0.125rem" }}
              />
            </button>
          </div>
        )}

        {/* Theme consent after save */}
        {showThemeConsent && themeSuggestionId && (
          <RegionalThemeConsentBanner
            suggestedPaletteId={themeSuggestionId}
            regionLabel={themeRegionLabel}
            onSwitch={handleThemeResolved}
            onKeep={handleThemeResolved}
          />
        )}

        {saveError && !showThemeConsent && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 25%, transparent)", color: "var(--color-danger)" }}>
            <i className="ri-error-warning-line text-xs flex-shrink-0" />{saveError}
          </div>
        )}
        {!showThemeConsent && (
          <div className="flex gap-3">
            <button onClick={handleCancel}
              className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer whitespace-nowrap"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)", background: "var(--color-surface)" }}>
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={sanityLoading}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-70 flex items-center justify-center gap-2"
              style={{ background: color }}>
              {sanityLoading
                ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Checking...</>
                : existing ? "Save Changes" : makeActive ? "Add & Set Active" : "Add Location"
              }
            </button>
          </div>
        )}
        {showThemeConsent && (
          <p className="text-[10px] text-center" style={{ color: "var(--color-ink-faint)" }}>
            Location saved — resolve the theme above to finish
          </p>
        )}
      </div>
    </div>
  );
}

// ─── ConversationStep wrapper ─────────────────────────────────────────────────
interface StepProps {
  number: number;
  question: string;
  hint?: string;
  color: string;
  complete: boolean;
  children: React.ReactNode;
}
function ConversationStep({ number, question, hint, color, complete, children }: StepProps) {
  return (
    <div className="flex gap-3.5">
      {/* Step indicator */}
      <div className="flex flex-col items-center gap-1.5 flex-shrink-0">
        <div
          className="w-7 h-7 flex items-center justify-center rounded-full text-xs font-extrabold transition-all flex-shrink-0"
          style={complete
            ? { background: color, color: "var(--color-card)" }
            : { background: "var(--color-surface-alt)", color: "var(--color-ink-faint)" }
          }
        >
          {complete ? <i className="ri-check-line text-xs" /> : number}
        </div>
        <div className="w-px flex-1 min-h-[12px] rounded-full" style={{ background: complete ? `${color}30` : "var(--color-surface-border)" }} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 pb-2">
        <p className="text-sm font-bold mb-0.5" style={{ color: "var(--color-ink)" }} dangerouslySetInnerHTML={{ __html: question }} />
        {hint && <p className="text-[11px] mb-3" style={{ color: "var(--color-ink-faint)" }}>{hint}</p>}
        {!hint && <div className="mb-3" />}
        {children}
      </div>
    </div>
  );
}

// ─── Claude defaults card ─────────────────────────────────────────────────────
interface ClaudeDefaultsCardProps {
  loading: boolean;
  defaults: SmartDefaults | null;
  locationName: string;
  color: string;
  applied: boolean;
  onApply: () => void;
  onDismiss: () => void;
}
function ClaudeDefaultsCard({ loading, defaults, locationName, color, applied, onApply, onDismiss }: ClaudeDefaultsCardProps) {
  if (applied) return null;

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ borderColor: `${color}35`, background: `${color}06` }}
    >
      {/* Card header */}
      <div className="flex items-center gap-2.5 px-4 py-3 border-b" style={{ borderColor: `${color}20`, background: `${color}0a` }}>
        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${color}20` }}>
          {loading
            ? <div className="w-3.5 h-3.5 border-2 border-current/20 rounded-full animate-spin" style={{ borderTopColor: color }} />
            : <i className="ri-ai-generate text-sm" style={{ color }} />
          }
        </div>
        <div>
          <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>
            {loading ? `Getting AI suggestions for ${locationName}...` : `Here's what I'd suggest for ${locationName}`}
          </p>
          {!loading && <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Based on latitude, climate, and your {locationName} system type</p>}
        </div>
      </div>

      {loading && (
        <div className="px-4 py-4">
          <div className="flex flex-col gap-2">
            {[60, 80, 50].map((w, i) => (
              <div key={i} className="h-3 rounded-full animate-pulse" style={{ width: `${w}%`, background: `${color}15` }} />
            ))}
          </div>
        </div>
      )}

      {!loading && defaults && (
        <div className="px-4 py-4">
          {/* Explanation */}
          <p className="text-xs leading-relaxed mb-4" style={{ color: "var(--color-ink-muted)" }}>{defaults.explanation}</p>

          {/* Suggestion pills grid */}
          <div className="grid grid-cols-2 gap-2 mb-4">
            <SuggestionPill icon="ri-sun-line" label="Panel tilt" value={`${defaults.tilt}°`} color={color} detail={defaults.tiltExplanation} />
            <SuggestionPill icon="ri-calendar-line" label="Seasons"
              value={defaults.seasons.length === 4 ? "Year-round" : defaults.seasons.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(", ")}
              color={color} detail={defaults.seasonExplanation} />
            <SuggestionPill icon="ri-battery-2-charge-line" label="Autonomy" value={`${defaults.autonomyDays} days`} color={color} detail={defaults.autonomyExplanation} />
            <SuggestionPill icon="ri-cloud-line" label="Shade risk" value={defaults.shadeRisk.charAt(0).toUpperCase() + defaults.shadeRisk.slice(1)} color={color} />
          </div>

          {/* Apply button */}
          <div className="flex items-center gap-2">
            <button onClick={onApply}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 flex-1"
              style={{ background: color }}>
              <i className="ri-magic-line text-sm" />
              Apply all suggestions
            </button>
            <button onClick={onDismiss}
              className="px-3 py-2.5 rounded-xl text-xs cursor-pointer whitespace-nowrap border transition-all"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-faint)" }}>
              Skip
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Suggestion pill ──────────────────────────────────────────────────────────
function SuggestionPill({ icon, label, value, color, detail }: { icon: string; label: string; value: string; color: string; detail?: string }) {
  return (
    <div className="flex flex-col gap-1 px-3 py-2.5 rounded-xl border" style={{ background: "var(--color-card)", borderColor: `${color}25` }}>
      <div className="flex items-center gap-1.5">
        <i className={`${icon} text-xs`} style={{ color }} />
        <span className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--color-ink-faint)" }}>{label}</span>
      </div>
      <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>{value}</p>
      {detail && <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>{detail}</p>}
    </div>
  );
}
