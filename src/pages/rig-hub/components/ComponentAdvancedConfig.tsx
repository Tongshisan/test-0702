/**
 * ComponentAdvancedConfig — Inline advanced configuration panels
 * for solar arrays and batteries in Rig Hub Components tab.
 *
 * This is NOT editing product database specs (brand, model, Ah, W).
 * This is configuring HOW that component is installed in THIS specific rig:
 * - Solar: tilt angle, azimuth, shade risk, mount type, series/parallel strings
 * - Battery: series/parallel wiring topology, individual series/parallel counts
 * - MPPT: linked solar arrays, alternator source
 *
 * All writes go directly to atomicInventory via the parent's onUpdate handler.
 */

import { useState, useCallback } from "react";
import type { AtomicSolarArray, AtomicBattery, AtomicChargeController } from "@/lib/atomicComponents";
import { recommendTiltAngle, recommendAzimuth, mountTypeToTempRise } from "@/lib/atomicComponents";

// ── Palette ───────────────────────────────────────────────────────────────
const P = {
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  border: "var(--color-border)",
  surface: "var(--color-surface-alt)",
  card: "var(--color-card)",
};

// ── Shared sub-components ─────────────────────────────────────────────────

function FieldRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex-1 min-w-0 pt-1">
        <p className="text-xs font-semibold" style={{ color: P.ink }}>{label}</p>
        {hint && <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: P.inkFaint }}>{hint}</p>}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  );
}

function NumberInput({
  value,
  onChange,
  min,
  max,
  step,
  unit,
  placeholder,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  placeholder?: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <input
        type="number"
        value={value ?? ""}
        onChange={(e) => {
          const v = e.target.value === "" ? null : parseFloat(e.target.value);
          onChange(v);
        }}
        min={min}
        max={max}
        step={step ?? 1}
        placeholder={placeholder ?? "—"}
        className="w-20 px-2.5 py-1.5 rounded-lg border outline-none text-xs font-semibold text-right"
        style={{ background: P.card, borderColor: P.border, color: P.ink }}
      />
      {unit && <span className="text-[10px] font-semibold" style={{ color: P.inkFaint }}>{unit}</span>}
    </div>
  );
}

function PillSelect<T extends string>({
  value,
  options,
  onChange,
  color,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  color?: string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className="px-2.5 py-1 rounded-full text-[10px] font-bold border cursor-pointer whitespace-nowrap transition-all"
          style={
            value === opt.value
              ? { background: color ?? "var(--color-build)", borderColor: color ?? "var(--color-build)", color: "#fff" }
              : { background: P.surface, borderColor: P.border, color: P.inkMuted }
          }
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

// ── Solar Array Advanced Config ────────────────────────────────────────────

interface SolarAdvancedConfigProps {
  array: AtomicSolarArray;
  systemVoltage: number;
  locationLat: number | null;
  onChange: (updated: AtomicSolarArray) => void;
}

const MOUNT_TYPES: { value: AtomicSolarArray["mountType"]; label: string }[] = [
  { value: "flush-bonded", label: "Flush bonded" },
  { value: "flush-minimal-gap", label: "Flush (small gap)" },
  { value: "standoff-brackets", label: "Standoff brackets" },
  { value: "tilt-rack", label: "Tilt rack" },
  { value: "portable-ground", label: "Portable / ground" },
  { value: "elevated-bimini", label: "Bimini / elevated" },
];

const SHADE_RISK: { value: AtomicSolarArray["shadeRisk"]; label: string }[] = [
  { value: "none", label: "None" },
  { value: "light", label: "Light" },
  { value: "moderate", label: "Moderate" },
  { value: "heavy", label: "Heavy" },
];

const SOILING: { value: NonNullable<AtomicSolarArray["soilingLevel"]>; label: string }[] = [
  { value: "clean", label: "Clean" },
  { value: "moderate", label: "Moderate" },
  { value: "heavy", label: "Heavy" },
  { value: "coastal", label: "Coastal/salt" },
];

const PANEL_AGE: { value: NonNullable<AtomicSolarArray["panelAge"]>; label: string }[] = [
  { value: "new", label: "New" },
  { value: "seasoned", label: "1–3 yrs" },
  { value: "aged", label: "3–8 yrs" },
  { value: "very_old", label: "8+ yrs" },
];

const MOUNTING_TYPE: { value: AtomicSolarArray["mounting"]; label: string }[] = [
  { value: "roof_fixed", label: "Roof fixed" },
  { value: "tilt", label: "Adjustable tilt" },
  { value: "portable", label: "Portable" },
  { value: "ground", label: "Ground" },
];

const WIRING_OPTIONS: { value: string; label: string }[] = [
  { value: "1S", label: "All parallel" },
  { value: "series", label: "All series" },
  { value: "series-parallel", label: "Series-parallel" },
];

export function SolarAdvancedConfig({ array, systemVoltage, locationLat, onChange }: SolarAdvancedConfigProps) {
  const recommendedTilt = recommendTiltAngle(locationLat, array.mounting);
  const recommendedAzimuth = recommendAzimuth(locationLat);
  const mountTemp = array.mountType ? mountTypeToTempRise(array.mountType) : null;

  const stringVoc = array.voc != null ? (array.voc * (array.seriesCount ?? 1)).toFixed(1) : null;

  const update = useCallback((partial: Partial<AtomicSolarArray>) => {
    onChange({ ...array, ...partial });
  }, [array, onChange]);

  return (
    <div className="space-y-4 pt-3">
      {/* Panel orientation */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-wider mb-2" style={{ color: "var(--color-build)" }}>
          Panel Orientation
        </p>
        <div className="space-y-3">
          <FieldRow
            label="Tilt angle"
            hint={recommendedTilt != null ? `Recommended: ${recommendedTilt}° for your latitude` : "0° = flat, 90° = vertical"}
          >
            <NumberInput
              value={array.tiltAngle}
              onChange={(v) => update({ tiltAngle: v })}
              min={0}
              max={90}
              unit="°"
              placeholder={recommendedTilt?.toString() ?? "—"}
            />
          </FieldRow>
          <FieldRow
            label="Panel direction (azimuth)"
            hint={recommendedAzimuth != null ? `Recommended: ${recommendedAzimuth}° (${recommendedAzimuth === 0 ? "North" : recommendedAzimuth === 180 ? "South" : ""}—facing)` : "0° = North, 180° = South"}
          >
            <NumberInput
              value={array.azimuth}
              onChange={(v) => update({ azimuth: v })}
              min={0}
              max={359}
              unit="°"
              placeholder={recommendedAzimuth?.toString() ?? "—"}
            />
          </FieldRow>
          <FieldRow label="Mount type" hint={mountTemp ? `${mountTemp.label} → panel runs ~${mountTemp.riseC}°C above ambient` : "Affects temperature derating estimate"}>
            <div className="flex flex-wrap gap-1.5 justify-end max-w-[200px]">
              {MOUNT_TYPES.map((opt) => (
                <button
                  key={opt.value ?? "null"}
                  onClick={() => update({ mountType: opt.value })}
                  className="px-2 py-1 rounded-full text-[10px] font-bold border cursor-pointer whitespace-nowrap transition-all"
                  style={
                    array.mountType === opt.value
                      ? { background: "var(--color-build)", borderColor: "var(--color-build)", color: "#fff" }
                      : { background: P.surface, borderColor: P.border, color: P.inkMuted }
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </FieldRow>
        </div>
      </div>

      {/* Shading + soiling */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-wider mb-2" style={{ color: "var(--color-build)" }}>
          Real-World Conditions
        </p>
        <div className="space-y-3">
          <FieldRow label="Shade exposure" hint="How much shade hits these panels during the day?">
            <PillSelect
              value={array.shadeRisk}
              options={SHADE_RISK}
              onChange={(v) => update({ shadeRisk: v })}
              color="var(--color-build)"
            />
          </FieldRow>
          <FieldRow label="Soiling / dust" hint="Affects output by 2–10%">
            <PillSelect
              value={array.soilingLevel ?? "moderate"}
              options={SOILING}
              onChange={(v) => update({ soilingLevel: v })}
              color="var(--color-build)"
            />
          </FieldRow>
          <FieldRow label="Panel age" hint="Affects degradation estimate">
            <PillSelect
              value={array.panelAge ?? "new"}
              options={PANEL_AGE}
              onChange={(v) => update({ panelAge: v })}
              color="var(--color-build)"
            />
          </FieldRow>
        </div>
      </div>

      {/* String wiring */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-wider mb-2" style={{ color: "var(--color-build)" }}>
          Wiring Configuration
        </p>
        <div className="space-y-3">
          <FieldRow label="Panels in series" hint="Multiplies voltage — must not exceed MPPT max PV voltage">
            <NumberInput
              value={array.seriesCount}
              onChange={(v) => update({ seriesCount: Math.max(1, v ?? 1) })}
              min={1}
              max={array.qty}
              unit="panels/string"
            />
          </FieldRow>
          <FieldRow label="Parallel strings" hint="Multiplies current — Voc stays the same per string">
            <NumberInput
              value={array.parallelCount}
              onChange={(v) => update({ parallelCount: Math.max(1, v ?? 1) })}
              min={1}
              max={array.qty}
              unit="strings"
            />
          </FieldRow>
          {stringVoc && (
            <div className="flex items-center gap-2 rounded-lg px-3 py-2" style={{ background: `color-mix(in srgb, var(--color-build) 6%, var(--color-surface))`, border: "1px solid color-mix(in srgb, var(--color-build) 18%, var(--color-border))" }}>
              <i className="ri-information-line text-xs" style={{ color: "var(--color-build)" }} />
              <p className="text-[10px] leading-relaxed" style={{ color: P.inkMuted }}>
                String Voc: {stringVoc}V · {array.qty} panels total in {array.seriesCount ?? 1}S{array.parallelCount ?? 1}P config
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Electrical specs */}
      {(array.voc != null || array.isc != null) && (
        <div>
          <p className="text-[10px] font-black uppercase tracking-wider mb-2" style={{ color: "var(--color-build)" }}>
            Electrical Specs (per panel)
          </p>
          <div className="space-y-2">
            <FieldRow label="Voc (open circuit)" hint="Used to check MPPT compatibility">
              <NumberInput
                value={array.voc}
                onChange={(v) => update({ voc: v })}
                min={0}
                max={300}
                step={0.1}
                unit="V"
              />
            </FieldRow>
            <FieldRow label="Isc (short circuit)" hint="Used for fuse sizing">
              <NumberInput
                value={array.isc}
                onChange={(v) => update({ isc: v })}
                min={0}
                max={30}
                step={0.1}
                unit="A"
              />
            </FieldRow>
            <FieldRow label="Vmp (max power)" hint="Optimal operating voltage">
              <NumberInput
                value={array.vmp}
                onChange={(v) => update({ vmp: v })}
                min={0}
                max={300}
                step={0.1}
                unit="V"
              />
            </FieldRow>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Battery Advanced Config ────────────────────────────────────────────────

interface BatteryAdvancedConfigProps {
  battery: AtomicBattery;
  systemVoltage: number;
  onChange: (updated: AtomicBattery) => void;
}

const CHEMISTRY_OPTIONS: { value: AtomicBattery["chemistry"]; label: string }[] = [
  { value: "lifepo4", label: "LiFePO4" },
  { value: "agm", label: "AGM" },
  { value: "gel", label: "Gel" },
  { value: "lead-acid", label: "Flooded LA" },
];

export function BatteryAdvancedConfig({ battery, systemVoltage, onChange }: BatteryAdvancedConfigProps) {
  const bankVoltage = battery.nominalVoltage * (battery.seriesCount ?? 1);
  const totalAh = battery.nominalAh * (battery.parallelCount ?? 1);
  const isVoltageMismatch = bankVoltage !== systemVoltage;

  const update = useCallback((partial: Partial<AtomicBattery>) => {
    onChange({ ...battery, ...partial });
  }, [battery, onChange]);

  return (
    <div className="space-y-4 pt-3">
      {/* Wiring topology */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-wider mb-2" style={{ color: "var(--color-success)" }}>
          Wiring Configuration
        </p>
        <div className="space-y-3">
          <FieldRow label="Batteries in series" hint={`Series multiplies voltage: ${battery.nominalVoltage}V × ${battery.seriesCount ?? 1} = ${bankVoltage}V`}>
            <NumberInput
              value={battery.seriesCount}
              onChange={(v) => update({ seriesCount: Math.max(1, v ?? 1) })}
              min={1}
              max={8}
              unit="in series"
            />
          </FieldRow>
          <FieldRow label="Parallel strings" hint={`Parallel multiplies capacity: ${battery.nominalAh}Ah × ${battery.parallelCount ?? 1} = ${totalAh}Ah`}>
            <NumberInput
              value={battery.parallelCount}
              onChange={(v) => update({ parallelCount: Math.max(1, v ?? 1) })}
              min={1}
              max={8}
              unit="strings"
            />
          </FieldRow>

          {/* Voltage mismatch warning */}
          {isVoltageMismatch && (
            <div className="flex items-start gap-2 rounded-lg px-3 py-2" style={{ background: "rgba(220,38,38,0.05)", border: "1px solid rgba(220,38,38,0.2)" }}>
              <i className="ri-error-warning-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
              <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-danger)" }}>
                Bank voltage {bankVoltage}V doesn&apos;t match {systemVoltage}V system — adjust series count or system voltage.
              </p>
            </div>
          )}

          {!isVoltageMismatch && (
            <div className="flex items-center gap-2 rounded-lg px-3 py-2" style={{ background: "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-success) 18%, var(--color-border))" }}>
              <i className="ri-check-line text-xs" style={{ color: "var(--color-success)" }} />
              <p className="text-[10px] leading-relaxed" style={{ color: P.inkMuted }}>
                {totalAh}Ah at {bankVoltage}V = {Math.round(totalAh * bankVoltage / 1000 * 10) / 10}kWh total
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Charge/discharge limits */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-wider mb-2" style={{ color: "var(--color-success)" }}>
          BMS / Charge Limits (per unit)
        </p>
        <div className="space-y-3">
          <FieldRow label="Max discharge current" hint="From BMS spec sheet — overrides chemistry estimate">
            <NumberInput
              value={battery.maxDischargeA}
              onChange={(v) => update({ maxDischargeA: v })}
              min={0}
              max={2000}
              unit="A"
              placeholder="Auto"
            />
          </FieldRow>
          <FieldRow label="Max charge current" hint="From BMS spec sheet — overrides chemistry estimate">
            <NumberInput
              value={battery.maxChargeA}
              onChange={(v) => update({ maxChargeA: v })}
              min={0}
              max={1000}
              unit="A"
              placeholder="Auto"
            />
          </FieldRow>
        </div>
        <p className="text-[9px] mt-2 leading-relaxed" style={{ color: P.inkFaint }}>
          Leaving blank uses chemistry-based estimates (LiFePO4 = 1C discharge, 0.5C charge). Set from your BMS manual for accurate compatibility warnings.
        </p>
      </div>
    </div>
  );
}

// ── MPPT Advanced Config ───────────────────────────────────────────────────

interface MpptAdvancedConfigProps {
  controller: AtomicChargeController;
  solarArrays: AtomicSolarArray[];
  chargeControllers?: AtomicChargeController[];
  onChange: (updated: AtomicChargeController) => void;
}

export function MpptAdvancedConfig({ controller, solarArrays, chargeControllers = [], onChange }: MpptAdvancedConfigProps) {
  const [pendingSwap, setPendingSwap] = useState<{
    arrId: string;
    arrName: string;
    fromCtrlName: string;
    fromCtrlId: string | null;
  } | null>(null);

  const update = useCallback((partial: Partial<AtomicChargeController>) => {
    onChange({ ...controller, ...partial });
  }, [controller, onChange]);

  const toggleArray = useCallback((arrayId: string) => {
    const current = controller.sourceSolarArrayIds;
    const next = current.includes(arrayId)
      ? current.filter((id) => id !== arrayId)
      : [...current, arrayId];
    update({ sourceSolarArrayIds: next });
  }, [controller.sourceSolarArrayIds, update]);

  return (
    <div className="space-y-4 pt-3">
      <div>
        <p className="text-[10px] font-black uppercase tracking-wider mb-2" style={{ color: "#059669" }}>
          Charging Sources
        </p>

        {/* Linked solar arrays */}
        {solarArrays.length > 0 && (
          <div className="space-y-2 mb-3">
            <p className="text-[10px] font-semibold mb-1" style={{ color: P.inkMuted }}>Solar arrays connected to this controller:</p>
            {solarArrays.map((arr) => {
              const linked = controller.sourceSolarArrayIds.includes(arr.id);
              const alreadyLinkedElsewhere = !linked && arr.linkedMpptId != null && arr.linkedMpptId !== controller.id;
              const linkedCtrl = alreadyLinkedElsewhere ? chargeControllers.find((c) => c.id === arr.linkedMpptId) : null;
              const ctrlLabel = linkedCtrl ? `${linkedCtrl.brand} ${linkedCtrl.model}` : "another controller";
              const arrayLabel = arr.name || `${arr.brand} ${arr.model}`;
              return (
                <button
                  key={arr.id}
                  onClick={() => {
                    if (alreadyLinkedElsewhere) {
                      setPendingSwap({
                        arrId: arr.id,
                        arrName: arrayLabel,
                        fromCtrlName: ctrlLabel,
                        fromCtrlId: arr.linkedMpptId ?? null,
                      });
                    } else {
                      toggleArray(arr.id);
                    }
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border cursor-pointer transition-all text-left"
                  style={{
                    background: linked ? "color-mix(in srgb, #059669 6%, var(--color-surface))" : alreadyLinkedElsewhere ? "color-mix(in srgb, var(--color-warning) 4%, var(--color-surface))" : P.surface,
                    borderColor: linked ? "color-mix(in srgb, #059669 30%, var(--color-border))" : alreadyLinkedElsewhere ? "color-mix(in srgb, var(--color-warning) 30%, var(--color-border))" : P.border,
                  }}
                >
                  <div className="w-5 h-5 flex items-center justify-center rounded flex-shrink-0" style={{ background: linked ? "#059669" : alreadyLinkedElsewhere ? "color-mix(in srgb, var(--color-warning) 30%, var(--color-border))" : P.border }}>
                    {linked && <i className="ri-check-line text-[10px] text-white" />}
                    {alreadyLinkedElsewhere && <i className="ri-link-m text-[10px]" style={{ color: "var(--color-warning)" }} />}
                  </div>
                  <div className="min-w-0">
                    <p className={`text-xs font-semibold truncate ${alreadyLinkedElsewhere ? "italic" : ""}`} style={{ color: P.ink }}>{arrayLabel}</p>
                    <p className="text-[10px]" style={{ color: P.inkFaint }}>{arr.qty}× {arr.wattsPerPanel}W = {arr.qty * arr.wattsPerPanel}W</p>
                    {alreadyLinkedElsewhere && (
                      <p className="text-[9px] mt-0.5 flex items-center gap-1" style={{ color: "var(--color-warning)" }}>
                        <i className="ri-link-m text-[8px]" />Linked to {ctrlLabel}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Alternator source */}
        <button
          onClick={() => update({ sourceAlternator: !controller.sourceAlternator })}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border cursor-pointer transition-all text-left"
          style={{
            background: controller.sourceAlternator ? "color-mix(in srgb, var(--color-travel) 6%, var(--color-surface))" : P.surface,
            borderColor: controller.sourceAlternator ? "color-mix(in srgb, var(--color-travel) 30%, var(--color-border))" : P.border,
          }}
        >
          <div className="w-5 h-5 flex items-center justify-center rounded flex-shrink-0" style={{ background: controller.sourceAlternator ? "var(--color-travel)" : P.border }}>
            {controller.sourceAlternator && <i className="ri-check-line text-[10px] text-white" />}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold" style={{ color: P.ink }}>Vehicle alternator</p>
            <p className="text-[10px]" style={{ color: P.inkFaint }}>This controller has a DC input from the alternator</p>
          </div>
        </button>
      </div>

      {/* PV input specs */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-wider mb-2" style={{ color: "#059669" }}>
          Input Specs
        </p>
        <div className="space-y-3">
          <FieldRow label="Max PV voltage" hint="MPPT hard limit — must exceed Voc of linked arrays">
            <NumberInput
              value={controller.maxPvVoltage}
              onChange={(v) => update({ maxPvVoltage: v })}
              min={0}
              max={600}
              unit="V"
            />
          </FieldRow>
          <FieldRow label="Max PV input watts" hint="Nameplate power limit if spec'd">
            <NumberInput
              value={controller.maxPvWatts}
              onChange={(v) => update({ maxPvWatts: v })}
              min={0}
              max={6000}
              unit="W"
            />
          </FieldRow>
        </div>
      </div>

      {/* Swap confirmation modal */}
      {pendingSwap && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center" style={{ background: "rgba(0,0,0,0.35)" }}>
          <div className="rounded-2xl border p-5 max-w-sm w-full mx-4 shadow-xl" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))" }}>
                <i className="ri-exchange-line text-sm" style={{ color: "var(--color-warning)" }} />
              </div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Move solar array?</p>
            </div>
            <p className="text-[11px] leading-relaxed mb-1" style={{ color: "var(--color-ink-muted)" }}>
              <strong>{pendingSwap.arrName}</strong> is currently linked to <strong style={{ color: "var(--color-ink)" }}>{pendingSwap.fromCtrlName}</strong>.
            </p>
            <p className="text-[11px] leading-relaxed mb-1" style={{ color: "var(--color-ink-muted)" }}>
              Do you want to move it to <strong>{controller.brand} {controller.model}</strong> instead?
            </p>
            {pendingSwap.fromCtrlId && (() => {
              const arraysOnSourceCtrl = solarArrays.filter((a) => a.linkedMpptId === pendingSwap.fromCtrlId).length;
              if (arraysOnSourceCtrl <= 1) {
                return (
                  <div className="rounded-lg p-2.5 mb-3 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-danger) 18%, var(--color-border))" }}>
                    <i className="ri-alert-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-danger)" }} />
                    <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-danger)" }}>
                      <strong>{pendingSwap.fromCtrlName}</strong> will have <strong>no solar arrays</strong> connected. This affects your dashboard calculations.
                    </p>
                  </div>
                );
              }
              return null;
            })()}
            <div className="flex items-center gap-2 mt-3">
              <button onClick={() => setPendingSwap(null)} className="flex-1 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
                Keep on {pendingSwap.fromCtrlName}
              </button>
              <button onClick={() => {
                toggleArray(pendingSwap.arrId);
                setPendingSwap(null);
              }} className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-warning)" }}>
                <i className="ri-arrow-right-line mr-1" />Move to this controller
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Quantity Editor ─────────────────────────────────────────────────────────

interface QtyEditorProps {
  qty: number;
  onQtyChange: (newQty: number) => void;
  min?: number;
  max?: number;
  label?: string;
}

export function QtyEditor({ qty, onQtyChange, min = 1, max = 16, label = "Qty" }: QtyEditorProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>{label}</span>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onQtyChange(Math.max(min, qty - 1))}
          disabled={qty <= min}
          className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer disabled:opacity-40 transition-all"
          style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}
        >
          <i className="ri-subtract-line text-[10px]" style={{ color: "var(--color-ink-muted)" }} />
        </button>
        <span className="w-7 text-center text-xs font-bold" style={{ color: "var(--color-ink)" }}>{qty}</span>
        <button
          onClick={() => onQtyChange(Math.min(max, qty + 1))}
          disabled={qty >= max}
          className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer disabled:opacity-40 transition-all"
          style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}
        >
          <i className="ri-add-line text-[10px]" style={{ color: "var(--color-ink-muted)" }} />
        </button>
      </div>
    </div>
  );
}