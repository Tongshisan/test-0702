import { useState, useCallback, useEffect } from "react";
import AskWattTabSection from "./AskWattTabSection";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import {
  OffGridSystem,
  SYSTEM_TYPE_META,
  upsertSystemAsync,
} from "@/lib/systemData";
import { normalizeAndValidateSystem } from "@/lib/systemSchema";
import LoginModal from "@/components/feature/LoginModal";
import RigIdentityPhotoUploader from "./RigIdentityPhotoUploader";
import AutocompleteInput from "@/components/base/AutocompleteInput";
import Pill from "@/components/base/Pill";
import Toggle from "@/components/base/Toggle";
import {
  fuzzyFindMake,
  fuzzyFindModel,
  getModelsByMake,
  findExactVehicle,
  fuzzyFindVariant,
  resolveVehicleWithVariant,
  getVariantsByMakeModel,
  type VehicleDefaults,
} from "@/lib/vehicleDatabase";
import PageHelpDrawer, { HelpButton } from "@/components/feature/PageHelpDrawer";
import { RIG_HUB_TAB_HELP } from "./RigHubHelpTab";
import { P } from "../identity/constants";
import RigTabShell from "./RigTabShell";


interface Props {
  system: OffGridSystem;
  onSystemChanged: () => void;
  highlightRings?: Set<string>;
  activeSeason?: import("@/lib/seasonDetect").SeasonKey;
}

type BuildStatus = "planning" | "building" | "built";
type PrimaryUse = "weekend" | "fulltime" | "touring" | "work";
type AlternatorType = "standard" | "smart" | "variable";

const VOLTAGE_OPTS = [12, 24] as const;
const ALT_TYPE_OPTS: AlternatorType[] = ["standard", "smart", "variable"];

/* Rig types that typically have shore power */
const SHORE_DEFAULT_TYPES = new Set(["rv", "caravan", "camper_trailer", "skoolie"]);

/* Shore options by detected region */
function getShoreOpts(): { label: string; val: number }[] {
  const lang = (navigator.language ?? "").toLowerCase();
  const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone ?? "").toLowerCase();

  // AU / NZ: 10A plugs are standard
  const isAU = lang.startsWith("en-au") || lang.startsWith("en-nz")
    || tz.startsWith("australia/") || tz.startsWith("pacific/auckland")
    || tz.startsWith("pacific/chatham");

  // US / CA / MX: 15A/30A/50A NEMA
  const isUS = lang.startsWith("en-us") || lang.startsWith("en-ca")
    || tz.startsWith("america/");

  // Europe incl. UK: 16A/32A CEE plugs
  const isEU = lang.startsWith("en-gb") || lang.startsWith("de") || lang.startsWith("fr")
    || lang.startsWith("nl") || lang.startsWith("es") || lang.startsWith("it")
    || lang.startsWith("pl") || lang.startsWith("pt") || lang.startsWith("sv")
    || lang.startsWith("da") || lang.startsWith("no") || lang.startsWith("fi")
    || tz.startsWith("europe/") || tz.startsWith("atlantic/");

  if (isAU) {
    return [
      { label: "10A (AU)", val: 10 },
      { label: "15A heavy", val: 15 },
      { label: "32A caravan", val: 32 },
    ];
  }
  if (isUS) {
    return [
      { label: "15A standard", val: 15 },
      { label: "30A RV", val: 30 },
      { label: "50A RV", val: 50 },
    ];
  }
  if (isEU) {
    return [
      { label: "16A CEE", val: 16 },
      { label: "32A CEE", val: 32 },
    ];
  }
  // Generic fallback — no 10A AU
  return [
    { label: "15A", val: 15 },
    { label: "16A CEE", val: 16 },
    { label: "30A", val: 30 },
    { label: "32A CEE", val: 32 },
  ];
}

/* ── Label helper ──────────────────────────────────────────────── */
function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: P.inkFaint }}>
      {children}
    </p>
  );
}

/* ── Fact chip ─────────────────────────────────────────────────── */
function FactChip({ icon, label }: { icon: string; label: string }) {
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold"
      style={{ background: P.aSoft, color: P.aText }}
    >
      <i className={`${icon} text-[9px]`} />
      {label}
    </span>
  );
}

export default function RigIdentityTab({ system, onSystemChanged, highlightRings: _highlightRings, activeSeason: _activeSeason }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(system.name ?? "");
  const [voltage, setVoltage] = useState<number>(system.voltage ?? 12);
  const [type, setType] = useState<string>(system.type ?? "van");
  const [photoUrl, setPhotoUrl] = useState<string | null>(system.photoUrl ?? null);

  /* Vehicle */
  const [make, setMake] = useState(system.vehicleMake ?? "");
  const [model, setModel] = useState(system.vehicleModel ?? "");
  const [year, setYear] = useState(system.vehicleYear ?? "");
  const [trim, setTrim] = useState(system.vehicleTrim ?? "");

  /* Alternator */
  const [altEnabled, setAltEnabled] = useState(!!system.alternator?.hasAlternator);
  const [altAmps, setAltAmps] = useState(system.alternator?.alternatorAmps ?? 100);
  const [altType, setAltType] = useState<AlternatorType>(system.alternator?.alternatorType ?? "standard");

  /* Usage */
  const [buildStatus, setBuildStatus] = useState<BuildStatus | null>(system.buildStatus ?? null);
  const [primaryUse, setPrimaryUse] = useState<PrimaryUse | null>(system.primaryUse as PrimaryUse | null ?? null);
  const [autonomy, setAutonomy] = useState<number>(system.autonomyDays ?? 2);

  /* Shore */
  const [shoreEnabled, setShoreEnabled] = useState(!!system.shorePower?.hasInlet || SHORE_DEFAULT_TYPES.has(system.type ?? ""));
  const [shoreAmps, setShoreAmps] = useState(() => system.shorePower?.inletAmps ?? getShoreOpts()[0]?.val ?? 16);

  /* UI */
  const [saving, setSaving] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [showSavedToast, setShowSavedToast] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const helpContent = RIG_HUB_TAB_HELP.rig;

  /* Autocomplete */
  const [makeSuggs, setMakeSuggs] = useState<string[]>([]);
  const [modelSuggs, setModelSuggs] = useState<string[]>([]);
  const [trimSuggs, setTrimSuggs] = useState<string[]>([]);

  /* Reset draft when system changes externally */
  useEffect(() => {
    setName(system.name ?? "");
    setVoltage(system.voltage ?? 12);
    setType(system.type ?? "van");
    setPhotoUrl(system.photoUrl ?? null);
    setMake(system.vehicleMake ?? "");
    setModel(system.vehicleModel ?? "");
    setYear(system.vehicleYear ?? "");
    setTrim(system.vehicleTrim ?? "");
    setBuildStatus(system.buildStatus ?? null);
    setPrimaryUse((system.primaryUse as PrimaryUse | null) ?? null);
    setAutonomy(system.autonomyDays ?? 2);
    setAltEnabled(!!system.alternator?.hasAlternator);
    setAltAmps(system.alternator?.alternatorAmps ?? 100);
    setAltType(system.alternator?.alternatorType ?? "standard");
    setShoreEnabled(!!system.shorePower?.hasInlet || SHORE_DEFAULT_TYPES.has(system.type ?? ""));
    setShoreAmps(system.shorePower?.inletAmps ?? getShoreOpts()[0]?.val ?? 16);
  }, [system]);

  /* ── Vehicle database derived values ── */
  const baseVehicle: VehicleDefaults | undefined = make && model
    ? findExactVehicle(make, model)
    : undefined;

  const yearNum = year.length >= 4 ? parseInt(year, 10) : null;
  const isValidYear = !!yearNum && yearNum >= 1900 && yearNum <= 2100;

  const knownVariants = make && model ? getVariantsByMakeModel(make, model) : [];

  const resolvedVehicle: VehicleDefaults | undefined = (() => {
    if (!baseVehicle || !isValidYear || !trim) return undefined;
    const v = fuzzyFindVariant(trim, make, model);
    if (v) return resolveVehicleWithVariant(baseVehicle, trim);
    return baseVehicle;
  })();

  /* Auto-populate alternator values when trim resolves (but DO NOT auto-enable) */
  useEffect(() => {
    if (!resolvedVehicle) return;
    if (resolvedVehicle.alternatorAmps) {
      setAltAmps(resolvedVehicle.alternatorAmps);
    }
  }, [resolvedVehicle?.alternatorAmps]);

  /* ── Autocomplete handlers ── */
  const handleMakeChange = useCallback((val: string) => {
    setMake(val);
    if (val.length >= 1) {
      const found = fuzzyFindMake(val);
      setMakeSuggs(found ? [found] : []);
    } else {
      setMakeSuggs([]);
    }
  }, []);

  const handleMakeSelect = useCallback((val: string) => {
    if (val !== make) {
      setMake(val);
      setModel("");
      setYear("");
      setTrim("");
    }
    setMakeSuggs([]);
  }, [make]);

  const handleModelChange = useCallback((val: string) => {
    setModel(val);
    if (val.length >= 1 && make) {
      const found = fuzzyFindModel(val, make);
      setModelSuggs(found ? [found] : getModelsByMake(make));
    } else {
      setModelSuggs(make ? getModelsByMake(make) : []);
    }
  }, [make]);

  const handleModelSelect = useCallback((val: string) => {
    setModel(val);
    setModelSuggs([]);
  }, []);

  const handleYearChange = useCallback((val: string) => {
    setYear(val);
  }, []);

  const handleTrimChange = useCallback((val: string) => {
    setTrim(val);
    if (val.length >= 1 && make && model) {
      const matches = knownVariants
        .filter((v) => v.code.toLowerCase().includes(val.toLowerCase()))
        .map((v) => v.code);
      setTrimSuggs(matches.slice(0, 6));
    } else {
      setTrimSuggs([]);
    }
  }, [make, model, knownVariants]);

  const handleTrimSelect = useCallback((val: string) => {
    setTrim(val);
    setTrimSuggs([]);
    const variant = fuzzyFindVariant(val, make, model);
    if (variant?.alternatorAmps) {
      setAltAmps(variant.alternatorAmps);
    }
  }, [make, model]);



  /* ── Type change → update shore default ── */
  const handleTypeChange = useCallback((val: string) => {
    setType(val);
    if (SHORE_DEFAULT_TYPES.has(val) && !shoreEnabled) {
      setShoreEnabled(true);
    }
  }, [shoreEnabled]);

  /* ── Save ── */
  const handleSave = useCallback(async () => {
    if (!user) { setLoginOpen(true); return; }
    setSaving(true);
    try {
      const patch: Partial<OffGridSystem> = {
        name: name.trim() || system.name,
        voltage: voltage as 12 | 24,
        type: type as import("@/lib/systemData").SystemType,
        autonomyDays: autonomy,
        photoUrl,
        vehicleMake: make || null,
        vehicleModel: model || null,
        vehicleYear: year || null,
        vehicleTrim: trim || null,
        buildStatus,
        primaryUse,
        alternator: altEnabled
          ? { hasAlternator: true, alternatorAmps: altAmps, alternatorType: altType, engineType: "diesel" }
          : null,
        shorePower: shoreEnabled
          ? { hasInlet: true, inletAmps: shoreAmps, inletType: shoreAmps === 10 ? "10a_aus" : shoreAmps === 30 ? "30a_rv" : shoreAmps === 50 ? "50a_rv" : shoreAmps === 32 ? "32a_cee" : shoreAmps === 16 ? "16a_cee" : "15a_standard" }
          : null,
      };

      if (resolvedVehicle) {
        patch.vehicleLengthM = resolvedVehicle.lengthM;
        patch.vehicleHeightM = resolvedVehicle.heightM;
        patch.vehicleWidthM = resolvedVehicle.widthM;
        if (resolvedVehicle.payloadKg) patch.vehicleWeightKg = resolvedVehicle.payloadKg * 2.5;
      }

      const merged = { ...system, ...patch, updatedAt: new Date().toISOString() };
      const validated = normalizeAndValidateSystem(merged);
      await upsertSystemAsync(validated);
      showToast("Rig profile saved", "success");
      setShowSavedToast(true);
      onSystemChanged();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      showToast("Could not save", "error", msg);
    } finally {
      setSaving(false);
    }
  }, [
    user, system, name, voltage, type, autonomy, photoUrl,
    make, model, year, trim, buildStatus, primaryUse,
    altEnabled, altAmps, altType, shoreEnabled, shoreAmps,
    resolvedVehicle, showToast, onSystemChanged,
  ]);

  /* Auto-dismiss saved toast */
  useEffect(() => {
    if (!showSavedToast) return;
    const t = setTimeout(() => setShowSavedToast(false), 2500);
    return () => clearTimeout(t);
  }, [showSavedToast]);

  /* ── Dirty check ── */
  const isDirty =
    name !== (system.name ?? "") ||
    voltage !== system.voltage ||
    type !== system.type ||
    photoUrl !== (system.photoUrl ?? null) ||
    make !== (system.vehicleMake ?? "") ||
    model !== (system.vehicleModel ?? "") ||
    year !== (system.vehicleYear ?? "") ||
    trim !== (system.vehicleTrim ?? "") ||
    altEnabled !== !!system.alternator?.hasAlternator ||
    altAmps !== (system.alternator?.alternatorAmps ?? 100) ||
    altType !== (system.alternator?.alternatorType ?? "standard") ||
    shoreEnabled !== !!system.shorePower?.hasInlet ||
    shoreAmps !== (system.shorePower?.inletAmps ?? 15);

  const meta = SYSTEM_TYPE_META[type] ?? SYSTEM_TYPE_META[system.type];
  const validSystemTypes = Object.keys(SYSTEM_TYPE_META);
  const SHORE_OPTS = getShoreOpts();

  return (
    <>
      <RigTabShell
        icon="ri-car-line"
        title="What kind of rig is this?"
        description="Set the name, type, voltage, vehicle details, and how it charges while driving or plugged in."
        color={meta.color}
        headerAction={<HelpButton onClick={() => setHelpOpen(true)} color={meta.color} />}
      >
        <div className="space-y-5">

        {/* ── 1. HERO: Photo + Name / Type / Voltage ── */}
        <div data-section="name" className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: P.border }}>
          <div className="p-5 space-y-4">
            <RigIdentityPhotoUploader
              system={system}
              onPhotoChanged={(url) => setPhotoUrl(url)}
              onSystemChanged={onSystemChanged}
            />

            {/* Name */}
            <div>
              <FieldLabel>Rig name</FieldLabel>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                placeholder="e.g. The Desert Fox"
                className="w-full px-3 py-2.5 rounded-xl border text-sm font-bold outline-none transition-colors input-one-mind"
                style={{ background: "var(--color-surface)", borderColor: P.border, color: P.ink }}
              />
              <div className="flex items-center justify-between mt-1">
                <p className="text-[10px]" style={{ color: P.inkFaint }}>
                  This is how your rig appears everywhere on the platform
                </p>
                <span className="text-[10px] font-mono" style={{ color: P.inkFaint }}>
                  {name.length}/40
                </span>
              </div>
            </div>

            {/* Type / Voltage */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <FieldLabel>Rig type</FieldLabel>
                <select
                  value={type}
                  onChange={(e) => handleTypeChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border text-sm outline-none cursor-pointer input-one-mind"
                  style={{ background: "var(--color-surface)", borderColor: P.border, color: P.ink }}
                >
                  {validSystemTypes.map((t) => (
                    <option key={t} value={t}>{SYSTEM_TYPE_META[t].label}</option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel>System voltage</FieldLabel>
                <div className="flex gap-1.5">
                  {VOLTAGE_OPTS.map((v) => (
                    <button
                      key={v}
                      onClick={() => setVoltage(v)}
                      className="w-20 py-2 rounded-lg border text-sm font-bold cursor-pointer transition-all whitespace-nowrap"
                      style={
                        voltage === v
                          ? { background: meta.color, borderColor: meta.color, color: "#fff" }
                          : { background: "var(--color-surface)", borderColor: P.border, color: P.inkMuted }
                      }
                    >
                      {v}V
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── 2. VEHICLE ── */}
        <div data-section="vehicle" className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: P.border }}>
          {/* Section header strip */}
          <div className="flex items-center gap-2 px-5 py-3 border-b" style={{ background: "var(--color-surface)", borderColor: P.border }}>
            <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${SYSTEM_TYPE_META[type]?.color ?? P.a} 10%, transparent)` }}>
              <i className={`${SYSTEM_TYPE_META[type]?.icon ?? "ri-car-line"} text-[11px]`} style={{ color: SYSTEM_TYPE_META[type]?.color ?? P.a }} />
            </div>
            <p className="text-[11px] font-black uppercase tracking-widest" style={{ color: P.inkFaint }}>Vehicle</p>
          </div>
          <div className="p-5 space-y-4">

            {/* Make / Model / Year */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <FieldLabel>Make</FieldLabel>
                <AutocompleteInput
                  value={make}
                  onChange={handleMakeChange}
                  onSelect={handleMakeSelect}
                  suggestions={makeSuggs}
                  placeholder="e.g. Toyota"
                />
              </div>
              <div>
                <FieldLabel>Model</FieldLabel>
                <AutocompleteInput
                  value={model}
                  onChange={handleModelChange}
                  onSelect={handleModelSelect}
                  suggestions={modelSuggs}
                  placeholder={make ? (getModelsByMake(make)[0] ?? "Model") : "Model"}
                  disabled={!make}
                />
              </div>
              <div>
                <FieldLabel>Year</FieldLabel>
                <input
                  type="number"
                  min={1900}
                  max={2100}
                  value={year}
                  onChange={(e) => handleYearChange(e.target.value)}
                  disabled={!make || !model}
                  placeholder="e.g. 2021"
                  className="w-full px-3 py-2 rounded-lg border text-sm outline-none disabled:opacity-40 input-one-mind"
                  style={{ background: "var(--color-surface)", borderColor: P.border, color: P.ink }}
                />
              </div>
            </div>

            {/* Trim */}
            {isValidYear && (
              <div>
                <FieldLabel>
                  Trim / Variant{" "}
                  <span className="font-normal normal-case tracking-normal" style={{ color: P.inkFaint }}>
                    — unlock factory dimensions &amp; alternator
                  </span>
                </FieldLabel>
                <AutocompleteInput
                  value={trim}
                  onChange={handleTrimChange}
                  onSelect={handleTrimSelect}
                  suggestions={trimSuggs.length > 0 ? trimSuggs : knownVariants.map((v) => v.code).slice(0, 6)}
                  placeholder={knownVariants.length > 0 ? `e.g. ${knownVariants[0].code}` : "e.g. SR5, LWB, 4x4"}
                  disabled={!make || !model || !isValidYear}
                />
                {knownVariants.length > 0 && (
                  <p className="text-[10px] mt-1" style={{ color: P.inkFaint }}>
                    {knownVariants.length} known variants for {make} {model}
                  </p>
                )}
              </div>
            )}

            {/* Factory profile */}
            {resolvedVehicle && trim && (
              <div className="rounded-xl border p-3.5 space-y-3" style={{ background: "color-mix(in srgb, var(--color-success) 4%, var(--color-surface))", borderColor: "color-mix(in srgb, var(--color-success) 20%, var(--color-surface-border))" }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)" }}>
                      <i className="ri-check-fill text-[10px]" style={{ color: "var(--color-success)" }} />
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-success)" }}>
                      Factory profile matched — {trim}
                    </p>
                  </div>
                  <span
                    className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                    style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}
                  >
                    Auto-populated
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  <FactChip icon="ri-arrow-left-right-line" label={`${resolvedVehicle.lengthM.toFixed(2)}m long`} />
                  <FactChip icon="ri-arrow-up-down-line" label={`${resolvedVehicle.heightM.toFixed(2)}m high`} />
                  <FactChip icon="ri-expand-width-line" label={`${resolvedVehicle.widthM.toFixed(2)}m wide`} />
                  {resolvedVehicle.payloadKg && (
                    <FactChip icon="ri-weight-line" label={`${(resolvedVehicle.payloadKg / 1000).toFixed(1)}t payload`} />
                  )}
                  <FactChip icon="ri-battery-charge-line" label={`${resolvedVehicle.alternatorAmps}A alternator`} />
                  <FactChip icon="ri-sun-line" label={`${resolvedVehicle.roofArea}m² roof`} />
                </div>
                {resolvedVehicle.notes && (
                  <p className="text-[10px] leading-relaxed" style={{ color: P.inkFaint }}>
                    {resolvedVehicle.notes}
                  </p>
                )}
              </div>
            )}

            {/* Hints */}
            {make && model && !year && (
              <p className="text-[11px]" style={{ color: P.inkMuted }}>
                Enter a year to unlock the variant selector and factory dimensions.
              </p>
            )}
            {make && model && isValidYear && !trim && (
              <p className="text-[11px]" style={{ color: P.inkMuted }}>
                Select a trim / variant to auto-populate factory dimensions, roof area, and alternator size.
              </p>
            )}
          </div>
        </div>

        {/* ── 3. CHARGING SOURCES — alternator + shore power grouped ── */}
        <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: P.border }}>
          <div className="flex items-center gap-2 px-5 py-3 border-b" style={{ background: "var(--color-surface)", borderColor: P.border }}>
            <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
              <i className="ri-flashlight-line text-[11px]" style={{ color: "var(--color-warning)" }} />
            </div>
            <p className="text-[11px] font-black uppercase tracking-widest" style={{ color: P.inkFaint }}>Charging Sources</p>
          </div>
          <div className="p-5 space-y-4">

            {/* Alternator */}
            <div data-section="alternator" className="rounded-xl border p-3.5" style={{ background: "var(--color-surface)", borderColor: P.border }}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)" }}
                  >
                    <i className="ri-battery-charge-line text-sm" style={{ color: "var(--color-success)" }} />
                  </div>
                  <div>
                    <p className="text-xs font-bold" style={{ color: P.ink }}>Alternator charging</p>
                    <p className="text-[10px]" style={{ color: P.inkFaint }}>
                      {resolvedVehicle
                        ? `${resolvedVehicle.alternatorAmps}A factory — override if upgraded`
                        : "Vehicle-native, auto-detected from trim"}
                    </p>
                  </div>
                </div>
                <Toggle value={altEnabled} onChange={setAltEnabled} />
              </div>

              {altEnabled && (
                <div className="space-y-3 animate-fade-up">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        value={altAmps}
                        onChange={(e) => setAltAmps(parseInt(e.target.value || "0", 10))}
                        className="w-20 px-2.5 py-1.5 rounded-lg text-sm border outline-none input-one-mind"
                        style={{ background: "var(--color-card)", borderColor: P.border, color: P.ink }}
                      />
                      <span className="text-xs" style={{ color: P.inkMuted }}>A</span>
                    </div>
                    {ALT_TYPE_OPTS.map((t) => (
                      <Pill key={t} active={altType === t} onClick={() => setAltType(t)}>
                        {t}
                      </Pill>
                    ))}
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    {resolvedVehicle && (
                      <button
                        onClick={() => { setAltAmps(resolvedVehicle.alternatorAmps); setAltType("standard"); }}
                        className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
                        style={{ color: "var(--color-build)" }}
                      >
                        <i className="ri-refresh-line mr-1" />
                        Reset to factory ({resolvedVehicle.alternatorAmps}A)
                      </button>
                    )}
                    <button
                      onClick={() => setAltEnabled(false)}
                      className="text-[10px] cursor-pointer whitespace-nowrap"
                      style={{ color: P.inkFaint }}
                    >
                      Mark as none / unsure
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Shore power */}
            <div className="rounded-xl border p-3.5" style={{ background: "var(--color-surface)", borderColor: P.border }}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)" }}
                  >
                    <i className="ri-plug-line text-sm" style={{ color: "var(--color-build)" }} />
                  </div>
                  <div>
                    <p className="text-xs font-bold" style={{ color: P.ink }}>Shore power inlet</p>
                    <p className="text-[10px]" style={{ color: P.inkFaint }}>
                      {shoreEnabled ? `${shoreAmps}A fitted` : "Not fitted"}
                    </p>
                  </div>
                </div>
                <Toggle value={shoreEnabled} onChange={setShoreEnabled} />
              </div>
              {shoreEnabled && (
                <div className="flex flex-wrap gap-2 animate-fade-up">
                  {SHORE_OPTS.map((opt) => (
                    <Pill
                      key={opt.val}
                      active={shoreAmps === opt.val}
                      onClick={() => setShoreAmps(opt.val)}
                    >
                      {opt.label}
                    </Pill>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>

        </div>
        {/* ── Ask Watt — Rig-specific questions ── */}
        <div className="mt-5">
          <AskWattTabSection
        system={system}
        prompts={[
          { icon: "ri-arrow-up-circle-line", label: "Best upgrade next?", question: "What's the single best upgrade for my {name} given my current setup?" },
          { icon: "ri-battery-charge-line", label: "Alternator powerful enough?", question: "Is my {name}'s alternator powerful enough to charge my battery bank while driving?" },
          { icon: "ri-flashlight-line", label: "Switch to 24V?", question: "Should I switch my {name} to a 24V system? What are the trade-offs?" },
            { icon: "ri-car-line", label: "Best rig type?", question: "What rig type is best for the kind of trips I plan with my {name}?" },
          ]}
        />
        </div>
      </RigTabShell>

      {/* ── Floating save toast ── */}
      <div
        className="fixed bottom-4 right-4 z-[200] transition-all duration-300 ease-out"
        style={{
          opacity: isDirty || showSavedToast || saving ? 1 : 0,
          transform: isDirty || showSavedToast || saving ? "translateY(0)" : "translateY(12px)",
          pointerEvents: isDirty || showSavedToast || saving ? "auto" : "none",
        }}
      >
        <div
          className="flex items-center gap-3 px-4 py-3 rounded-xl border"
          style={{
            background: "var(--color-card)",
            borderColor: P.border,
            boxShadow: "0 8px 32px color-mix(in srgb, #000 12%, transparent)",
          }}
        >
          {showSavedToast && !saving ? (
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)" }}>
                <i className="ri-check-line text-xs" style={{ color: "var(--color-success)" }} />
              </div>
              <p className="text-xs font-bold" style={{ color: "var(--color-success)" }}>Saved</p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                {isDirty && (
                  <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: P.aSoft }}>
                    <i className="ri-pencil-line text-xs" style={{ color: P.aText }} />
                  </div>
                )}
                <p className="text-xs font-bold" style={{ color: isDirty ? P.aText : P.inkFaint }}>
                  {isDirty ? "Unsaved changes" : saving ? "Saving..." : "All changes saved"}
                </p>
              </div>
              {isDirty && (
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-40 transition-opacity btn-one-mind"
                  style={{ background: meta.color }}
                >
                  {saving ? (
                    <><i className="ri-loader-4-line animate-spin" /> Saving...</>
                  ) : (
                    <><i className="ri-save-line" /> Save</>
                  )}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        contextMessage="Sign in to save your rig profile and get personalised sizing, component matches, and trip recommendations."
      />
      <PageHelpDrawer open={helpOpen} onClose={() => setHelpOpen(false)} content={helpContent} />
    </>
  );
}