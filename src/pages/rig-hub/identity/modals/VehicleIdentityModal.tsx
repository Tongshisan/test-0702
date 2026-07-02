/**
 * VehicleIdentityModal v4 — Gated factory profile:
 * - Make / Model / Year cascade — changing upstream clears downstream
 * - Variant only shows after valid year, filtered by make+model
 * - Factory profile only appears AFTER variant is selected
 */

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { usePalette } from "@/hooks/usePalette";
import ModalShell from "@/components/base/ModalShell";
import {
  OffGridSystem,
  BUILD_STATUS_META,
  PRIMARY_USE_META,
  SYSTEM_TYPE_META,
} from "@/lib/systemData";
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
import { P } from "../constants";

interface Props {
  open: boolean;
  onClose: () => void;
  system: OffGridSystem;
  onSave: (patch: Partial<OffGridSystem>) => void;
}

type BuildStatus = "planning" | "building" | "built";
type PrimaryUse = "weekend" | "fulltime" | "touring" | "work" | "emergency";

function getPrimaryUseOptions(systemType: string): PrimaryUse[] {
  const meta = SYSTEM_TYPE_META[systemType];
  const hasVehicle = meta?.hasVehicle ?? true;
  if (!hasVehicle) return ["weekend", "fulltime", "emergency"];
  if (systemType === "marine" || systemType === "houseboat" || systemType === "narrowboat") {
    return ["weekend", "fulltime", "work"];
  }
  if (systemType === "caravan" || systemType === "camper_trailer") {
    return ["weekend", "fulltime", "touring"];
  }
  return ["weekend", "fulltime", "touring", "work"];
}

export default function VehicleIdentityModal({ open, onClose, system, onSave }: Props) {
  const palette = usePalette();

  const [make, setMake] = useState(system.vehicleMake ?? "");
  const [model, setModel] = useState(system.vehicleModel ?? "");
  const [year, setYear] = useState(system.vehicleYear ?? "");
  const [trim, setTrim] = useState(system.vehicleTrim ?? "");
  const [buildStatus, setBuildStatus] = useState<BuildStatus | null>(system.buildStatus);
  const [primaryUse, setPrimaryUse] = useState<PrimaryUse | null>(system.primaryUse);

  const [altEnabled, setAltEnabled] = useState(!!system.alternator?.hasAlternator);
  const [altAmps, setAltAmps] = useState(system.alternator?.alternatorAmps ?? 100);
  const [altType, setAltType] = useState<"standard" | "smart" | "variable">(
    system.alternator?.alternatorType ?? "standard",
  );

  const [makeSuggestions, setMakeSuggestions] = useState<string[]>([]);
  const [modelSuggestions, setModelSuggestions] = useState<string[]>([]);
  const [variantSuggestions, setVariantSuggestions] = useState<string[]>([]);
  const [showMakeDropdown, setShowMakeDropdown] = useState(false);
  const [showModelDropdown, setShowModelDropdown] = useState(false);
  const [showVariantDropdown, setShowVariantDropdown] = useState(false);
  const makeRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<HTMLDivElement>(null);
  const trimRef = useRef<HTMLDivElement>(null);
  const makeInputRef = useRef<HTMLInputElement>(null);
  const modelInputRef = useRef<HTMLInputElement>(null);
  const trimInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setMake(system.vehicleMake ?? "");
    setModel(system.vehicleModel ?? "");
    setYear(system.vehicleYear ?? "");
    setTrim(system.vehicleTrim ?? "");
    setBuildStatus(system.buildStatus);
    setPrimaryUse(system.primaryUse);
    setAltEnabled(!!system.alternator?.hasAlternator);
    setAltAmps(system.alternator?.alternatorAmps ?? 100);
    setAltType(system.alternator?.alternatorType ?? "standard");
    setMakeSuggestions([]);
    setModelSuggestions([]);
    setVariantSuggestions([]);
    setShowMakeDropdown(false);
    setShowModelDropdown(false);
    setShowVariantDropdown(false);
  }, [open]);

  const yearNum = useMemo(() => {
    const n = parseInt(year, 10);
    if (Number.isNaN(n)) return null;
    if (year.length < 4) return null;
    return n;
  }, [year]);

  const baseVehicle: VehicleDefaults | undefined = useMemo(() => {
    if (!make || !model) return undefined;
    return findExactVehicle(make, model);
  }, [make, model]);

  // Only resolve factory profile when trim is selected
  const resolvedVehicle: VehicleDefaults | undefined = useMemo(() => {
    if (!baseVehicle || !yearNum || yearNum < 1900 || yearNum > 2100) return undefined;
    if (!trim || trim.trim().length === 0) return undefined;
    return resolveVehicleWithVariant(baseVehicle, trim);
  }, [baseVehicle, trim, yearNum]);

  const isYearInRange = useMemo(() => {
    if (!baseVehicle || !yearNum || yearNum < 1900) return true;
    const [from, to] = baseVehicle.years;
    return yearNum >= from && yearNum <= to;
  }, [baseVehicle, yearNum]);

  const isValidYear = useMemo(() => {
    if (!yearNum) return false;
    return yearNum >= 1900 && yearNum <= 2100;
  }, [yearNum]);

  const isValidVariant = useMemo(() => {
    if (!make || !model || !trim) return false;
    const variant = fuzzyFindVariant(trim, make, model);
    return !!variant;
  }, [make, model, trim]);

  const handleTrimChange = (val: string) => {
    setTrim(val);
    if (make && model && val.length >= 1) {
      const variants = getVariantsByMakeModel(make, model);
      const matches = variants
        .filter((v) => v.code.toLowerCase().includes(val.toLowerCase()))
        .map((v) => v.code);
      setVariantSuggestions(matches.slice(0, 6));
      setShowVariantDropdown(matches.length > 0);
    } else {
      setVariantSuggestions([]);
      setShowVariantDropdown(false);
    }
  };

  const selectVariant = (code: string) => {
    setTrim(code);
    setShowVariantDropdown(false);
    const variant = fuzzyFindVariant(code, make, model);
    if (variant?.alternatorAmps) {
      setAltAmps(variant.alternatorAmps);
      setAltEnabled(true);
    }
  };

  const handleMakeChange = (val: string) => {
    setMake(val);
    // Cascade: clear all downstream
    setModel("");
    setYear("");
    setTrim("");
    setAltAmps(100);
    setAltEnabled(false);
    setShowMakeDropdown(true);
    if (val.length >= 1) {
      const found = fuzzyFindMake(val);
      setMakeSuggestions(found ? [found] : []);
    } else {
      setMakeSuggestions([]);
    }
  };

  const selectMake = (m: string) => {
    setMake(m);
    setShowMakeDropdown(false);
    setTimeout(() => modelInputRef.current?.focus(), 50);
  };

  const handleModelChange = (val: string) => {
    setModel(val);
    // Cascade: clear year and trim when model changes
    setYear("");
    setTrim("");
    setAltAmps(100);
    setShowModelDropdown(true);
    if (val.length >= 1 && make) {
      const found = fuzzyFindModel(val, make);
      setModelSuggestions(found ? [found] : getModelsByMake(make));
    } else {
      setModelSuggestions(make ? getModelsByMake(make) : []);
    }
  };

  const selectModel = (m: string) => {
    setModel(m);
    setShowModelDropdown(false);
    setTimeout(() => {
      const yearEl = document.getElementById("viy-year-input");
      yearEl?.focus();
    }, 50);
  };

  // Cascade: clear trim when year changes
  const handleYearChange = (val: string) => {
    setYear(val);
    setTrim("");
  };

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (!makeRef.current?.contains(e.target as Node)) setShowMakeDropdown(false);
      if (!modelRef.current?.contains(e.target as Node)) setShowModelDropdown(false);
      if (!trimRef.current?.contains(e.target as Node)) setShowVariantDropdown(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleSave = useCallback(() => {
    const patch: Partial<OffGridSystem> = {
      vehicleMake: make || null,
      vehicleModel: model || null,
      vehicleYear: year || null,
      vehicleTrim: trim || null,
      buildStatus,
      primaryUse,
      alternator: altEnabled
        ? {
            hasAlternator: true,
            alternatorAmps: altAmps,
            alternatorType: altType,
            engineType: "diesel",
          }
        : null,
    };
    if (resolvedVehicle) {
      patch.vehicleLengthM = resolvedVehicle.lengthM;
      patch.vehicleHeightM = resolvedVehicle.heightM;
      patch.vehicleWidthM = resolvedVehicle.widthM;
      patch.vehicleWeightKg = resolvedVehicle.payloadKg
        ? resolvedVehicle.payloadKg * 2.5
        : null;
    }
    onSave(patch);
    onClose();
  }, [make, model, year, trim, buildStatus, primaryUse, altEnabled, altAmps, altType, resolvedVehicle, onSave, onClose]);

  const hasChanges =
    make !== (system.vehicleMake ?? "") ||
    model !== (system.vehicleModel ?? "") ||
    year !== (system.vehicleYear ?? "") ||
    trim !== (system.vehicleTrim ?? "") ||
    buildStatus !== system.buildStatus ||
    primaryUse !== system.primaryUse ||
    altEnabled !== !!system.alternator?.hasAlternator ||
    altAmps !== (system.alternator?.alternatorAmps ?? 100) ||
    altType !== (system.alternator?.alternatorType ?? "standard");

  const primaryUseOptions = getPrimaryUseOptions(system.type);
  const knownVariants = make && model ? getVariantsByMakeModel(make, model) : [];

  // Factory profile: ONLY show after variant is selected and resolved
  const showFactoryProfile = !!resolvedVehicle && !!trim && trim.trim().length > 0 && isValidVariant;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Vehicle & Identity"
      icon="ri-car-line"
      maxWidth="32rem"
    >
      <div className="px-5 pb-6 space-y-5">
        {/* Make / Model / Year */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative" ref={makeRef}>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: P.inkFaint }}>
              Make
            </label>
            <input
              ref={makeInputRef}
              type="text"
              value={make}
              onChange={(e) => handleMakeChange(e.target.value)}
              onFocus={() => make.length >= 1 && setShowMakeDropdown(true)}
              placeholder="e.g. Mercedes-Benz"
              className="w-full px-3 py-2 rounded-lg text-sm border outline-none"
              style={{ background: P.bg, borderColor: P.border, color: P.ink }}
            />
            {showMakeDropdown && makeSuggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 rounded-lg border overflow-hidden z-[600]" style={{ background: P.bg, borderColor: P.border, boxShadow: "0 4px 16px rgba(0,0,0,0.12)" }}>
                {makeSuggestions.map((m) => (
                  <button key={m} onClick={() => selectMake(m)} className="w-full text-left px-3 py-2 text-sm cursor-pointer hover:opacity-80 transition-opacity" style={{ color: P.ink }}>
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative" ref={modelRef}>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: P.inkFaint }}>
              Model
            </label>
            <input
              ref={modelInputRef}
              type="text"
              value={model}
              onChange={(e) => handleModelChange(e.target.value)}
              onFocus={() => setShowModelDropdown(true)}
              placeholder={make ? `e.g. ${getModelsByMake(make)[0] ?? "Model"}` : "Model"}
              disabled={!make}
              className="w-full px-3 py-2 rounded-lg text-sm border outline-none disabled:opacity-50"
              style={{ background: P.bg, borderColor: P.border, color: P.ink }}
            />
            {showModelDropdown && modelSuggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 rounded-lg border overflow-hidden z-[600] max-h-40 overflow-y-auto" style={{ background: P.bg, borderColor: P.border, boxShadow: "0 4px 16px rgba(0,0,0,0.12)" }}>
                {modelSuggestions.map((m) => (
                  <button key={m} onClick={() => selectModel(m)} className="w-full text-left px-3 py-2 text-sm cursor-pointer hover:opacity-80 transition-opacity" style={{ color: P.ink }}>
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: P.inkFaint }}>
              Year
            </label>
            <input
              id="viy-year-input"
              type="number"
              min={1900}
              max={2100}
              value={year}
              onChange={(e) => handleYearChange(e.target.value)}
              placeholder="2008"
              disabled={!make || !model}
              className="w-full px-3 py-2 rounded-lg text-sm border outline-none disabled:opacity-50"
              style={{ background: P.bg, borderColor: P.border, color: P.ink }}
            />
            {!isYearInRange && baseVehicle && isValidYear && (
              <p className="text-[10px] mt-1" style={{ color: "#dc2626" }}>
                Year outside range ({baseVehicle.years[0]}–{baseVehicle.years[1]})
              </p>
            )}
          </div>
        </div>

        {/* Trim / Variant — only after valid year */}
        {isValidYear && (
          <div className="relative" ref={trimRef}>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: P.inkFaint }}>
              Trim / Variant <span className="font-normal normal-case tracking-normal" style={{ color: P.inkFaint }}>(required for factory profile)</span>
            </label>
            <input
              ref={trimInputRef}
              type="text"
              value={trim}
              onChange={(e) => handleTrimChange(e.target.value)}
              onFocus={() => {
                if (knownVariants.length > 0) {
                  setVariantSuggestions(knownVariants.map((v) => v.code).slice(0, 6));
                  setShowVariantDropdown(true);
                }
              }}
              placeholder={knownVariants.length > 0 ? `e.g. ${knownVariants[0].code}` : "e.g. 315 CDI, 4x4, LWB"}
              disabled={!make || !model || !isValidYear}
              className="w-full px-3 py-2 rounded-lg text-sm border outline-none disabled:opacity-50"
              style={{ background: P.bg, borderColor: P.border, color: P.ink }}
            />
            {showVariantDropdown && variantSuggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 rounded-lg border overflow-hidden z-[600] max-h-40 overflow-y-auto" style={{ background: P.bg, borderColor: P.border, boxShadow: "0 4px 16px rgba(0,0,0,0.12)" }}>
                {variantSuggestions.map((code) => (
                  <button key={code} onClick={() => selectVariant(code)} className="w-full text-left px-3 py-2 text-sm cursor-pointer hover:opacity-80 transition-opacity flex items-center justify-between" style={{ color: P.ink }}>
                    <span>{code}</span>
                    {fuzzyFindVariant(code, make, model)?.alternatorAmps && (
                      <span className="text-[10px]" style={{ color: P.inkFaint }}>
                        {fuzzyFindVariant(code, make, model)?.alternatorAmps}A alt
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
            {knownVariants.length > 0 && !isValidVariant && trim && (
              <p className="text-[10px] mt-1" style={{ color: "var(--color-warning)" }}>
                {trim} is not a known variant — select from the dropdown or type a custom trim
              </p>
            )}
            <p className="text-[10px] mt-1" style={{ color: P.inkFaint }}>
              {knownVariants.length > 0
                ? `${knownVariants.length} known variants for ${make} ${model}`
                : "Type a trim code or body style"}
            </p>
          </div>
        )}

        {/* ── Resolved Factory Profile ── ONLY after variant is selected */}
        {showFactoryProfile && resolvedVehicle && (
          <div className="rounded-xl border p-3 space-y-3" style={{ background: P.surface, borderColor: P.border }}>
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: P.inkFaint }}>
                Factory profile — read only
              </p>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.12)", color: "#16a34a" }}>
                <i className="ri-check-line text-[9px] mr-0.5" />
                {trim}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <InfoChip label={`${resolvedVehicle.lengthM.toFixed(2)}m long`} icon="ri-arrow-left-right-line" />
              <InfoChip label={`${resolvedVehicle.heightM.toFixed(2)}m high`} icon="ri-arrow-up-down-line" />
              <InfoChip label={`${resolvedVehicle.widthM.toFixed(2)}m wide`} icon="ri-arrow-left-right-line" />
              {resolvedVehicle.payloadKg && (
                <InfoChip label={`${(resolvedVehicle.payloadKg / 1000).toFixed(1)}t payload`} icon="ri-weight-line" />
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <InfoChip label={`${resolvedVehicle.alternatorAmps}A alternator`} icon="ri-battery-charge-line" />
              <InfoChip label={`${resolvedVehicle.roofArea}m² roof`} icon="ri-sun-line" />
              <InfoChip label={`${resolvedVehicle.baseVoltage}V system`} icon="ri-flashlight-line" />
            </div>

            <p className="text-[10px] leading-relaxed" style={{ color: P.inkFaint }}>
              {resolvedVehicle.notes}
            </p>
          </div>
        )}

        {/* Hints for incomplete state */}
        {!showFactoryProfile && make && model && !year && (
          <p className="text-[11px]" style={{ color: P.inkMuted }}>
            Enter a year to unlock the variant selector.
          </p>
        )}
        {!showFactoryProfile && make && model && year && !trim && (
          <p className="text-[11px]" style={{ color: P.inkMuted }}>
            Select a trim / variant above to see the factory profile — alternator size, dimensions, and roof area vary by variant.
          </p>
        )}

        {/* Alternator */}
        <div className="rounded-xl border p-3" style={{ background: P.surface, borderColor: P.border }}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${palette.learn}12` }}>
                <i className="ri-battery-charge-line text-sm" style={{ color: palette.learn }} />
              </div>
              <div>
                <p className="text-xs font-bold" style={{ color: P.ink }}>Alternator</p>
                <p className="text-[10px]" style={{ color: P.inkFaint }}>
                  {resolvedVehicle
                    ? `${resolvedVehicle.alternatorAmps}A factory — override if upgraded`
                    : "Set if you have one"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="group relative">
                <button className="w-6 h-6 flex items-center justify-center rounded-full cursor-pointer" style={{ background: P.border, color: P.inkFaint }}>
                  <i className="ri-question-mark text-[10px]" />
                </button>
                <div className="absolute right-0 bottom-full mb-2 w-56 rounded-xl border p-3 z-50 hidden group-hover:block" style={{ background: P.bg, borderColor: P.border, boxShadow: "0 4px 16px color-mix(in srgb, #0000.08)" }}>
                  <p className="text-[11px] font-bold mb-1" style={{ color: P.ink }}>What is this?</p>
                  <p className="text-[10px] leading-relaxed" style={{ color: P.inkMuted }}>
                    Your vehicle alternator charges your house battery while driving. Toggle ON if your vehicle has one (most do). The factory amp rating is auto-detected from your make, model, year and variant — override it if you have an aftermarket alternator.
                  </p>
                </div>
              </div>
              <Toggle value={altEnabled} onChange={setAltEnabled} />
            </div>
          </div>

          {altEnabled && (
            <div className="flex items-center gap-3 flex-wrap animate-fade-up">
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  value={altAmps}
                  onChange={(e) => setAltAmps(parseInt(e.target.value || "0", 10))}
                  className="w-20 px-2.5 py-1.5 rounded-lg text-xs border outline-none"
                  style={{ background: P.bg, borderColor: P.border, color: P.ink }}
                />
                <span className="text-xs" style={{ color: P.inkMuted }}>A</span>
              </div>
              {(["standard", "smart", "variable"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setAltType(t)}
                  className="px-2.5 py-1.5 rounded-full text-[11px] font-bold border cursor-pointer transition-all whitespace-nowrap"
                  style={
                    altType === t
                      ? { background: palette.learn + "18", borderColor: palette.learn + "40", color: palette.learn }
                      : { background: P.bg, borderColor: P.border, color: P.inkMuted }
                  }
                >
                  {t}
                </button>
              ))}
              <button
                onClick={() => { setAltAmps(resolvedVehicle?.alternatorAmps ?? 100); setAltType("standard"); }}
                className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
                style={{ color: palette.learn }}
              >
                Reset to factory
              </button>
              <button
                onClick={() => { setAltEnabled(false); }}
                className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
                style={{ color: P.inkFaint }}
              >
                Unsure — leave off for now
              </button>
            </div>
          )}
        </div>

        {/* Build status */}
        <div>
          <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: P.inkFaint }}>
            Build status
          </label>
          <div className="flex flex-wrap gap-1.5">
            {(Object.entries(BUILD_STATUS_META) as [BuildStatus, typeof BUILD_STATUS_META[BuildStatus]][]).map(([key, meta]) => {
              const isActive = buildStatus === key;
              return (
                <button
                  key={key}
                  onClick={() => setBuildStatus(isActive ? null : key)}
                  className="px-3 py-1.5 rounded-full text-[11px] font-bold border cursor-pointer transition-all whitespace-nowrap"
                  style={
                    isActive
                      ? { background: P.a, borderColor: P.a, color: "#fff" }
                      : { background: P.surface, borderColor: P.border, color: P.inkMuted }
                  }
                >
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary use */}
        <div>
          <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: P.inkFaint }}>
            Primary use
          </label>
          <div className="flex flex-wrap gap-1.5">
            {primaryUseOptions.map((key) => {
              const meta = PRIMARY_USE_META[key];
              const isActive = primaryUse === key;
              return (
                <button
                  key={key}
                  onClick={() => setPrimaryUse(isActive ? null : key)}
                  className="px-3 py-1.5 rounded-full text-[11px] font-bold border cursor-pointer transition-all whitespace-nowrap"
                  style={
                    isActive
                      ? { background: P.a, borderColor: P.a, color: "#fff" }
                      : { background: P.surface, borderColor: P.border, color: P.inkMuted }
                  }
                >
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 pt-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap" style={{ color: P.inkMuted }}>
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!hasChanges}
            className="px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-40"
            style={{ background: palette.learn }}
          >
            Save
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/* ── Helpers ── */

function InfoChip({ label, icon }: { label: string; icon?: string }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold" style={{ background: P.aSoft, color: P.aText }}>
      {icon && <i className={`${icon} text-[9px]`} />}
      {label}
    </span>
  );
}

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className="relative w-11 h-6 rounded-full transition-colors cursor-pointer"
      style={{ background: value ? P.a : P.border }}
    >
      <div className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform" style={{ transform: value ? "translateX(22px)" : "translateX(2px)" }} />
    </button>
  );
}