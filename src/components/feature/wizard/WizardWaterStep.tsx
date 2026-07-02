/**
 * WizardWaterStep — Water & sanitation configuration during rig setup
 * Rebuilt from scratch to match the visual language of Rig, Location, Season, and Loads steps.
 */

import { useState, useCallback } from "react";
import SparkleBurst from "@/components/base/SparkleBurst";

export interface WaterConfig {
  freshCapacity: number;
  greyCapacity: number;
  blackType: "tank" | "cassette";
  blackCapacity: number;
  hotWaterSource: "truma" | "instant_gas" | "electric" | "none";
  lpgCylinders: number;
  lpgSizeKg: number;
}

export const DEFAULT_WATER_CONFIG: WaterConfig = {
  freshCapacity: 80,
  greyCapacity: 60,
  blackType: "cassette",
  blackCapacity: 20,
  hotWaterSource: "truma",
  lpgCylinders: 1,
  lpgSizeKg: 9,
};

interface WizardWaterStepProps {
  config: WaterConfig;
  onChange: (config: WaterConfig) => void;
  onBack: () => void;
  onNext: () => void;
  canAdvance: boolean;
  systemType?: string;
}

const LPG_SIZES = [4.5, 9, 13.5, 20];

// ── Autonomy estimate ─────────────────────────────────────────────────────
function getAutonomyDays(freshL: number): { days: number; label: string; color: string } {
  // Typical usage: ~15L/person/day for basic van life
  const perDay = 15;
  const days = Math.round(freshL / perDay);
  if (days <= 1) return { days, label: "1 day", color: "var(--color-danger)" };
  if (days <= 3) return { days, label: `${days} days`, color: "var(--color-warning)" };
  if (days <= 7) return { days, label: `${days} days`, color: "#f59e0b" };
  return { days, label: `${days}+ days`, color: "var(--color-success)" };
}

// ── Stepper component ─────────────────────────────────────────────────────
function Stepper({
  value,
  min,
  max,
  step,
  onChange,
  unit,
  color,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  unit: string;
  color: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => onChange(Math.max(min, value - step))}
        className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-all hover:opacity-80 flex-shrink-0"
        style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink-muted)" }}
      >
        <i className="ri-subtract-line text-xs" />
      </button>
      <div className="flex-1 text-center">
        <span className="text-xl font-black" style={{ color }}>{value}</span>
        <span className="text-xs ml-1" style={{ color: "var(--color-ink-faint)" }}>{unit}</span>
      </div>
      <button
        onClick={() => onChange(Math.min(max, value + step))}
        className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-all hover:opacity-80 flex-shrink-0"
        style={{ background: color, color: "white" }}
      >
        <i className="ri-add-line text-xs" />
      </button>
    </div>
  );
}

// ── Tank card ─────────────────────────────────────────────────────────────
function TankCard({
  icon,
  label,
  sublabel,
  value,
  min,
  max,
  step,
  onChange,
  unit,
  color,
  children,
}: {
  icon: string;
  label: string;
  sublabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  unit: string;
  color: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      className="rounded-2xl p-4"
      style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
    >
      <div className="flex items-center gap-3 mb-4">
        <div
          className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: `color-mix(in srgb, ${color} 10%, var(--color-surface))` }}
        >
          <i className={`${icon} text-base`} style={{ color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{label}</p>
          <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{sublabel}</p>
        </div>
      </div>
      <Stepper value={value} min={min} max={max} step={step} onChange={onChange} unit={unit} color={color} />
      {/* Visual fill bar */}
      <div className="mt-3 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${Math.min(100, (value / max) * 100)}%`, background: color }}
        />
      </div>
      {children}
    </div>
  );
}

export default function WizardWaterStep({
  config,
  onChange,
  onBack,
  onNext,
  canAdvance,
}: WizardWaterStepProps) {
  const [flash, setFlash] = useState<string | null>(null);

  const update = useCallback(<K extends keyof WaterConfig>(key: K, value: WaterConfig[K]) => {
    onChange({ ...config, [key]: value });
  }, [config, onChange]);

  const handleNext = useCallback(() => {
    setFlash("next");
    setTimeout(() => setFlash(null), 400);
    onNext();
  }, [onNext]);

  const autonomy = getAutonomyDays(config.freshCapacity);
  const totalLpgL = config.lpgCylinders > 0 ? (config.lpgCylinders * config.lpgSizeKg / 0.51) : 0;
  const usableLpgL = totalLpgL * 0.8;

  return (
    <div className="wizard-step-enter">
      {/* Back */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer hover:opacity-70 whitespace-nowrap"
          style={{ color: "var(--color-ink-muted)" }}
        >
          <i className="ri-arrow-left-line" /> Back
        </button>
      </div>

      {/* Title */}
      <div className="mb-5">
        <h2 className="text-xl md:text-2xl font-black mb-1" style={{ color: "var(--color-ink)" }}>
          Water &amp; gas
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          Tank sizes let us track your autonomy and water usage. Hot water source is set in your loads.
        </p>
      </div>

      {/* Autonomy summary strip */}
      <div
        className="rounded-xl px-4 py-3 mb-5 flex items-center gap-3"
        style={{
          background: `color-mix(in srgb, ${autonomy.color} 6%, var(--color-card))`,
          border: `1px solid color-mix(in srgb, ${autonomy.color} 20%, var(--color-border))`,
        }}
      >
        <div
          className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: `color-mix(in srgb, ${autonomy.color} 12%, var(--color-surface))` }}
        >
          <i className="ri-drop-line text-sm" style={{ color: autonomy.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            ~{autonomy.label} water autonomy
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
            Based on {config.freshCapacity}L fresh tank at ~15L/person/day
          </p>
        </div>
        <span
          className="text-xs font-black px-2.5 py-1 rounded-full flex-shrink-0"
          style={{ background: `color-mix(in srgb, ${autonomy.color} 12%, var(--color-surface))`, color: autonomy.color }}
        >
          {autonomy.days}d
        </span>
      </div>

      {/* Fresh water */}
      <div className="mb-4">
        <TankCard
          icon="ri-drop-fill"
          label="Fresh water tank"
          sublabel="Drinking, cooking, washing"
          value={config.freshCapacity}
          min={0}
          max={500}
          step={10}
          onChange={(v) => update("freshCapacity", v)}
          unit="L"
          color="var(--color-info)"
        />
      </div>

      {/* Grey water */}
      <div className="mb-4">
        <TankCard
          icon="ri-drop-line"
          label="Grey water tank"
          sublabel="Sink and shower waste"
          value={config.greyCapacity}
          min={0}
          max={300}
          step={10}
          onChange={(v) => update("greyCapacity", v)}
          unit="L"
          color="#64748b"
        />
      </div>

      {/* Black waste */}
      <div
        className="rounded-2xl p-4 mb-4"
        style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
      >
        <div className="flex items-center gap-3 mb-4">
          <div
            className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: "color-mix(in srgb, #7c3aed 10%, var(--color-surface))" }}
          >
            <i className="ri-box-3-line text-base" style={{ color: "#7c3aed" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Black waste</p>
            <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>Toilet waste management</p>
          </div>
        </div>

        {/* Type selector */}
        <div className="grid grid-cols-2 gap-2 mb-3">
          {[
            { key: "cassette" as const, icon: "ri-box-3-line", label: "Portable cassette", sub: "Removable, easy to empty" },
            { key: "tank" as const, icon: "ri-database-2-line", label: "Built-in tank", sub: "Fixed tank, dump station" },
          ].map((opt) => (
            <button
              key={opt.key}
              onClick={() => update("blackType", opt.key)}
              className="flex flex-col items-start gap-1.5 px-3 py-3 rounded-xl border-2 text-left cursor-pointer transition-all"
              style={{
                background: config.blackType === opt.key ? "color-mix(in srgb, #7c3aed 6%, var(--color-card))" : "var(--color-surface-muted)",
                borderColor: config.blackType === opt.key ? "#7c3aed" : "var(--color-border-light)",
              }}
            >
              <i className={`${opt.icon} text-sm`} style={{ color: config.blackType === opt.key ? "#7c3aed" : "var(--color-ink-faint)" }} />
              <span className="text-xs font-bold" style={{ color: config.blackType === opt.key ? "var(--color-ink)" : "var(--color-ink-muted)" }}>{opt.label}</span>
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{opt.sub}</span>
            </button>
          ))}
        </div>

        {/* Tank capacity — only for built-in */}
        {config.blackType === "tank" && (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Tank capacity</p>
            <Stepper
              value={config.blackCapacity}
              min={0}
              max={200}
              step={5}
              onChange={(v) => update("blackCapacity", v)}
              unit="L"
              color="#7c3aed"
            />
          </div>
        )}
      </div>

      {/* LPG */}
      <div
        className="rounded-2xl p-4 mb-5"
        style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}
      >
        <div className="flex items-center gap-3 mb-4">
          <div
            className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: "color-mix(in srgb, #f97316 10%, var(--color-surface))" }}
          >
            <i className="ri-fire-line text-base" style={{ color: "var(--color-warning)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>LPG cylinders</p>
            <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>Cooking, heating, hot water. Skip if gas-free.</p>
          </div>
          {config.lpgCylinders > 0 && (
            <span
              className="text-[10px] font-bold px-2 py-1 rounded-full flex-shrink-0"
              style={{ background: "color-mix(in srgb, #f97316 10%, var(--color-surface))", color: "var(--color-warning)" }}
            >
              {usableLpgL.toFixed(0)}L usable
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Count */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Cylinders</p>
            <Stepper
              value={config.lpgCylinders}
              min={0}
              max={4}
              step={1}
              onChange={(v) => update("lpgCylinders", v)}
              unit="×"
              color="var(--color-warning)"
            />
          </div>

          {/* Size */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Size each</p>
            <div className="grid grid-cols-2 gap-1.5">
              {LPG_SIZES.map((size) => (
                <button
                  key={size}
                  onClick={() => update("lpgSizeKg", size)}
                  className="py-2 rounded-xl text-xs font-bold border-2 cursor-pointer transition-all whitespace-nowrap"
                  style={config.lpgSizeKg === size
                    ? { background: "color-mix(in srgb, #f97316 10%, var(--color-card))", borderColor: "var(--color-warning)", color: "var(--color-warning)" }
                    : { background: "var(--color-surface-muted)", borderColor: "var(--color-border-light)", color: "var(--color-ink-muted)" }}
                >
                  {size}kg
                </button>
              ))}
            </div>
          </div>
        </div>

        {config.lpgCylinders > 0 && (
          <div
            className="mt-3 rounded-xl px-3 py-2.5 flex items-center gap-2"
            style={{ background: "color-mix(in srgb, #f97316 5%, var(--color-surface))", border: "1px solid color-mix(in srgb, #f97316 15%, var(--color-border))" }}
          >
            <i className="ri-information-line text-xs flex-shrink-0" style={{ color: "var(--color-warning)" }} />
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              {config.lpgCylinders}× {config.lpgSizeKg}kg = {totalLpgL.toFixed(0)}L total · ~{usableLpgL.toFixed(0)}L usable at 80% fill
            </p>
          </div>
        )}
      </div>

      {/* Next button */}
      <button
        onClick={handleNext}
        disabled={!canAdvance}
        className="relative w-full flex items-center justify-center gap-2 py-3.5 md:py-4 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90"
        style={{ background: "var(--color-learn)", boxShadow: "0 4px 20px color-mix(in srgb, var(--color-learn) 25%, transparent)" }}
      >
        <SparkleBurst active={!!flash} color="#ffffff" count={6} />
        <i className="ri-check-line" />
        Looks good — continue
      </button>
    </div>
  );
}