/**
 * BatteryConfigPanel v4
 * - DB specs are READ-ONLY (shown as locked reference fields)
 * - Only topology (S/P) and qty are editable
 * - Bank preview and performance merged into one section
 * - No wiring topology diagram — that lives in the Wire Guide
 * - All colors use theme CSS variables (no hardcoded hex)
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { type AtomicBattery } from "@/lib/atomicComponents";
import {
  batteryDischargeSpecSource,
  batteryChargeSpecSource,
  batteryBankMaxDischargeA,
  batteryBankMaxChargeA,
} from "@/lib/atomicComponents";
import {
  validateBatteryTopology,
  describeTopology,
} from "@/lib/topologyValidation";

interface Props {
  battery: AtomicBattery;
  systemVoltage: number;
  onChange: (battery: AtomicBattery) => void;
  onClose: () => void;
  isPreAdd?: boolean;
  /** Sizing target from AIComponentPicker — auto-configures topology */
  sizingTarget?: {
    batteryAh: number | null;
    solarW: number | null;
    inverterW: number | null;
    mpptA: number | null;
    derivation: string;
    autonomyDays: number;
    dailyWh: number;
    sunHours: number;
    voltage: number;
  } | null;
  /** Inverter continuous watts — used to calculate potential max DC draw */
  inverterW?: number | null;
  /** AC concurrent peak load — fallback if no inverter known */
  acConcurrentPeakW?: number | null;
}

function InfoTip({ text }: { text: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative inline-block">
      <button
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        onClick={() => setShow((s) => !s)}
        className="w-4 h-4 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0"
        style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
      >
        <i className="ri-question-line text-[10px]" />
      </button>
      {show && (
        <div
          className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-1 w-52 px-2.5 py-2 rounded-lg text-[11px] leading-relaxed shadow-lg"
          style={{ background: "var(--color-ink)", color: "var(--color-card)" }}
        >
          {text}
          <div className="absolute top-full left-1/2 -translate-x-1/2 w-2 h-2 rotate-45" style={{ background: "var(--color-ink)" }} />
        </div>
      )}
    </div>
  );
}

export default function BatteryConfigPanel({ battery, systemVoltage, onChange, onClose, isPreAdd, sizingTarget, inverterW, acConcurrentPeakW }: Props) {
  const [series, setSeries] = useState(battery.seriesCount);
  const [parallel, setParallel] = useState(battery.parallelCount);

  const isManual = battery.source === "manual";

  useEffect(() => {
    setSeries(battery.seriesCount);
    setParallel(battery.parallelCount);
  }, [battery]);

  // ── Voltage-aware series locking ──
  const voltageAwareSeries = useMemo(() => {
    if (battery.nominalVoltage === systemVoltage) return { locked: true as const, value: 1, reason: `${battery.nominalVoltage}V battery in ${systemVoltage}V system = 1S (series would over-voltage)` };
    if (systemVoltage % battery.nominalVoltage === 0) {
      const required = systemVoltage / battery.nominalVoltage;
      if (required <= 4) return { locked: true as const, value: required, reason: `${battery.nominalVoltage}V × ${required}S = ${systemVoltage}V system voltage` };
    }
    return { locked: false as const, value: 1, reason: null };
  }, [battery.nominalVoltage, systemVoltage]);

  useEffect(() => {
    if (voltageAwareSeries.locked && series !== voltageAwareSeries.value) {
      setSeries(voltageAwareSeries.value);
    }
  }, [voltageAwareSeries.locked, voltageAwareSeries.value, series]);

  // ── Auto-configure topology from sizing target ──
  const [autoConfigured, setAutoConfigured] = useState(false);
  useEffect(() => {
    if (!autoConfigured && isPreAdd && sizingTarget?.batteryAh) {
      const suggestedSeries = voltageAwareSeries.locked
        ? voltageAwareSeries.value
        : Math.max(1, Math.round(systemVoltage / battery.nominalVoltage));
      const suggestedParallel = Math.max(1, Math.ceil(sizingTarget.batteryAh / battery.nominalAh));
      setSeries(suggestedSeries);
      setParallel(suggestedParallel);
      setAutoConfigured(true);
    }
  }, [autoConfigured, isPreAdd, sizingTarget, battery.nominalAh, systemVoltage, battery.nominalVoltage, voltageAwareSeries.locked, voltageAwareSeries.value]);

  // Reset auto-configure when battery changes
  useEffect(() => {
    setAutoConfigured(false);
  }, [battery.id]);

  const bankVoltage = battery.nominalVoltage * series;
  const bankAh = battery.nominalAh * parallel;
  const chemLower = (battery.chemistry ?? "").toLowerCase();
  // LiFePO4 chemistry has a true nominal voltage of 3.2V per cell (12.8V for "12V", 25.6V for "24V").
  // Marketing labels use 12V/24V rounded down, but energy calculations need the actual chemistry voltage.
  const energyVoltage = chemLower === "lifepo4"
    ? (battery.nominalVoltage <= 15 ? 12.8 : 25.6) * series
    : bankVoltage;
  const bankWh = energyVoltage * bankAh;
  const usableWh = chemLower === "lifepo4" ? bankWh * 0.9 : bankWh * 0.5;
  const totalBatteries = series * parallel;
  const voltageMismatch = bankVoltage !== systemVoltage;

  const draftBattery: AtomicBattery = {
    ...battery,
    seriesCount: series,
    parallelCount: parallel,
    qty: totalBatteries,
  };

  const maxDischargeA = batteryBankMaxDischargeA(draftBattery);
  const maxChargeA = batteryBankMaxChargeA(draftBattery);
  const dischargeSource = batteryDischargeSpecSource(battery);
  const chargeSource = batteryChargeSpecSource(battery);
  const topologyIssues = validateBatteryTopology(draftBattery, systemVoltage, [draftBattery]);
  const topologyLabel = describeTopology(draftBattery);

  // ── Max DC draw from inverter (accounting for ~10% inefficiency, or 10% if unknown) ──
  const potentialMaxDrawA = useMemo(() => {
    // Use inverter watts if known, otherwise fallback to AC concurrent peak
    const baseW = (inverterW && inverterW > 0) ? inverterW : (acConcurrentPeakW && acConcurrentPeakW > 0 ? acConcurrentPeakW : null);
    if (!baseW) return null;
    // Default 10% inverter loss if no inverter in rig
    const efficiencyFactor = inverterW && inverterW > 0 ? 1.1 : 1.1;
    return Math.round((baseW / systemVoltage) * efficiencyFactor);
  }, [inverterW, acConcurrentPeakW, systemVoltage]);

  const handleApply = useCallback(() => {
    onChange({
      ...battery,
      qty: totalBatteries,
      seriesCount: series,
      parallelCount: parallel,
      wiring: series > 1 && parallel > 1 ? "series-parallel" : series > 1 ? "series" : "parallel",
    });
  }, [battery, totalBatteries, series, parallel, onChange]);

  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      {/* Header */}
      <div className="px-4 py-3 flex items-center justify-between" style={{ background: "color-mix(in srgb, var(--color-success) 8%, var(--color-surface))", borderBottom: "1px solid color-mix(in srgb, var(--color-success) 20%, var(--color-border))" }}>
        <div className="flex items-center gap-2">
          <i className="ri-battery-2-charge-line text-sm" style={{ color: "var(--color-success)" }} />
          <span className="text-sm font-bold" style={{ color: "var(--color-success)" }}>
            {isPreAdd ? "Configure Battery Before Adding" : "Battery Configuration"}
          </span>
          {isManual && (
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)" }}>
              unverified
            </span>
          )}
        </div>
        <button onClick={onClose} className="w-6 h-6 flex items-center justify-center rounded cursor-pointer" style={{ color: "var(--color-ink-muted)" }}>
          <i className="ri-close-line text-xs" />
        </button>
      </div>

      <div className="p-4 space-y-4">
        {/* Product identity — specs rolled into heading */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>
          <i className="ri-battery-2-charge-line text-sm" style={{ color: "var(--color-success)" }} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{battery.brand} {battery.model}</p>
            <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
              <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                {battery.chemistry.toUpperCase()} · {battery.nominalVoltage}V · {battery.nominalAh}Ah
              </span>
              {battery.maxChargeA != null && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 8%, var(--color-surface))", color: "var(--color-success)" }}>
                  {battery.maxChargeA}A chg {chargeSource === "estimated" ? "~" : ""}
                </span>
              )}
              {battery.maxDischargeA != null && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface))", color: "var(--color-warning)" }}>
                  {battery.maxDischargeA}A dis
                </span>
              )}
              {battery.maxDischargeA == null && battery.nominalAh && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface))", color: "var(--color-warning)" }}>
                  ~{Math.round(battery.nominalAh * (chemLower === "lifepo4" ? 1.0 : 0.5))}A dis (est.)
                </span>
              )}
            </div>
          </div>
          {dischargeSource === "estimated" && (
            <i className="ri-alert-line text-[10px] flex-shrink-0" style={{ color: "var(--color-warning)" }} title="Discharge spec estimated from chemistry" />
          )}
        </div>

        {/* Target traffic light — separate from topology */}
        {sizingTarget?.batteryAh && (
          <div className="rounded-lg p-3 flex items-start gap-2.5" style={{
            background: bankAh >= sizingTarget.batteryAh * 0.9
              ? "color-mix(in srgb, var(--color-success) 7%, var(--color-surface))"
              : bankAh >= sizingTarget.batteryAh * 0.5
                ? "color-mix(in srgb, var(--color-warning) 7%, var(--color-surface))"
                : "color-mix(in srgb, var(--color-danger) 7%, var(--color-surface))",
            border: `1.5px solid ${bankAh >= sizingTarget.batteryAh * 0.9
              ? "color-mix(in srgb, var(--color-success) 30%, var(--color-border))"
              : bankAh >= sizingTarget.batteryAh * 0.5
                ? "color-mix(in srgb, var(--color-warning) 30%, var(--color-border))"
                : "color-mix(in srgb, var(--color-danger) 30%, var(--color-border))"}`,
          }}>
            <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5" style={{
              background: bankAh >= sizingTarget.batteryAh * 0.9
                ? "var(--color-success)"
                : bankAh >= sizingTarget.batteryAh * 0.5
                  ? "var(--color-warning)"
                  : "var(--color-danger)",
            }}>
              <i className={`${bankAh >= sizingTarget.batteryAh * 0.9 ? "ri-check-line" : bankAh >= sizingTarget.batteryAh * 0.5 ? "ri-alert-line" : "ri-error-warning-line"} text-[9px] text-white`} />
            </div>
            <div className="flex-1 min-w-0">
              {/* Line 1: Target + configured */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-black" style={{ color: "var(--color-ink)" }}>
                  Target ~{sizingTarget.batteryAh}Ah
                </span>
                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>→</span>
                <span className="text-[10px] font-black" style={{
                  color: bankAh >= sizingTarget.batteryAh * 0.9 ? "var(--color-success)" : bankAh >= sizingTarget.batteryAh * 0.5 ? "var(--color-warning)" : "var(--color-danger)"
                }}>
                  {bankAh}Ah configured
                </span>
                {bankAh >= sizingTarget.batteryAh * 0.9 && (
                  <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}>✓ meets target</span>
                )}
                {bankAh < sizingTarget.batteryAh * 0.9 && bankAh >= sizingTarget.batteryAh * 0.5 && (
                  <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))", color: "var(--color-warning)" }}>
                    {Math.ceil((sizingTarget.batteryAh - bankAh) / battery.nominalAh)} more needed
                  </span>
                )}
                {bankAh < sizingTarget.batteryAh * 0.5 && (
                  <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 12%, var(--color-surface))", color: "var(--color-danger)" }}>significantly under</span>
                )}
              </div>
              {/* Line 2: Inverter draw + battery max */}
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                {potentialMaxDrawA != null && (
                  <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                    {inverterW && inverterW > 0
                      ? `Inverter max draw: ~${potentialMaxDrawA}A DC`
                      : `Proposed inverter max draw: ~${potentialMaxDrawA}A DC`}
                  </span>
                )}
                {potentialMaxDrawA != null && (
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>·</span>
                )}
                <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                  <i className="ri-arrow-down-circle-line mr-0.5" />
                  Battery max: {maxDischargeA}A
                  {dischargeSource === "estimated" && <span style={{ color: "var(--color-ink-faint)" }}>~</span>}
                </span>
                {potentialMaxDrawA != null && (
                  <span className="text-[9px] font-semibold" style={{ color: potentialMaxDrawA <= maxDischargeA ? "var(--color-success)" : "var(--color-danger)" }}>
                    {potentialMaxDrawA <= maxDischargeA ? " ✓" : " — exceeds bank!"}
                  </span>
                )}
              </div>
              {sizingTarget.derivation && (
                <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                  <i className="ri-lightbulb-flash-line mr-0.5" />{sizingTarget.derivation}
                </p>
              )}
              {autoConfigured && (
                <p className="text-[9px] mt-0.5 flex items-center gap-1" style={{ color: "var(--color-success)" }}>
                  <i className="ri-sparkling-2-line" style={{ fontSize: 9 }} />
                  Auto-configured: {series}S × {parallel}P to meet target
                </p>
              )}
              {voltageMismatch && (
                <p className="text-[9px] mt-0.5 font-semibold" style={{ color: "var(--color-danger)" }}>
                  <i className="ri-error-warning-line mr-0.5" />
                  {bankVoltage}V bank ≠ {systemVoltage}V system
                </p>
              )}
            </div>
          </div>
        )}

        {/* Bank topology */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Bank topology</p>
          <div className="rounded-lg p-3" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-border)" }}>


            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>
                  Series
                  <InfoTip text="Batteries wired end-to-end. Series adds voltage (nominal V × count) while amp-hour capacity stays the same. Match your bank voltage to your system voltage." />
                </label>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => !voltageAwareSeries.locked && setSeries((s) => Math.max(1, s - 1))}
                    disabled={voltageAwareSeries.locked}
                    className="w-8 h-9 flex items-center justify-center rounded-lg border cursor-pointer text-base font-bold flex-shrink-0 disabled:opacity-30 disabled:cursor-not-allowed"
                    style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                  >−</button>
                  <div className="flex-1 px-3 py-2 rounded-lg text-sm text-center font-bold" style={{
                    background: voltageAwareSeries.locked ? "color-mix(in srgb, var(--color-success) 6%, var(--color-card))" : "var(--color-card)",
                    border: `1px solid ${voltageAwareSeries.locked ? "color-mix(in srgb, var(--color-success) 30%, var(--color-border))" : "var(--color-border)"}`,
                    color: "var(--color-ink)",
                  }}>
                    {series}
                  </div>
                  <button
                    onClick={() => !voltageAwareSeries.locked && setSeries((s) => Math.min(8, s + 1))}
                    disabled={voltageAwareSeries.locked}
                    className="w-8 h-9 flex items-center justify-center rounded-lg border cursor-pointer text-base font-bold flex-shrink-0 disabled:opacity-30 disabled:cursor-not-allowed"
                    style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                  >+</button>
                </div>
                <p className="text-[9px] mt-1 font-semibold" style={{ color: "var(--color-ink-faint)" }}>
                  Bank voltage: {bankVoltage}V
                  {voltageAwareSeries.locked && (
                    <span className="ml-1.5 text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}>
                      <i className="ri-lock-line mr-0.5" style={{ fontSize: 7 }} />{voltageAwareSeries.reason}
                    </span>
                  )}
                </p>
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: "var(--color-ink-faint)" }}>
                  Parallel
                  <InfoTip text="Batteries wired side-by-side. Parallel adds amp-hour capacity (Ah × count) while voltage stays the same. More parallel = longer runtime, but needs balanced wiring." />
                </label>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setParallel((p) => Math.max(1, p - 1))}
                    className="w-8 h-9 flex items-center justify-center rounded-lg border cursor-pointer text-base font-bold flex-shrink-0"
                    style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                  >−</button>
                  <div className="flex-1 px-3 py-2 rounded-lg text-sm text-center font-bold" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", color: "var(--color-ink)" }}>
                    {parallel}
                  </div>
                  <button
                    onClick={() => setParallel((p) => Math.min(8, p + 1))}
                    className="w-8 h-9 flex items-center justify-center rounded-lg border cursor-pointer text-base font-bold flex-shrink-0"
                    style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                  >+</button>
                </div>
                <p className="text-[9px] mt-1 font-semibold" style={{ color: "var(--color-ink-faint)" }}>Bank capacity: {bankAh}Ah</p>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between rounded-md px-3 py-2" style={{ background: "color-mix(in srgb, var(--color-success) 8%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-success) 20%, var(--color-border))" }}>
              <span className="text-[10px] font-bold" style={{ color: "var(--color-success)" }}>{series}S × {parallel}P = <strong>{totalBatteries}</strong> {totalBatteries === 1 ? "unit" : "units"} &middot; {topologyLabel}</span>
              <i className="ri-information-line text-[10px]" style={{ color: "var(--color-success)" }} title="Series = voltage ×, Parallel = Ah ×" />
            </div>
          </div>
        </div>



        {/* Topology validation issues */}
        {topologyIssues.filter((i) => i.severity !== "info").length > 0 && (
          <div className="space-y-2">
            {topologyIssues.filter((i) => i.severity !== "info").map((issue) => (
              <div
                key={issue.id}
                className="rounded-lg p-2.5 flex items-start gap-2"
                style={{
                  background: issue.severity === "error"
                    ? "color-mix(in srgb, var(--color-danger) 6%, var(--color-surface))"
                    : "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))",
                  border: `1px solid ${issue.severity === "error"
                    ? "color-mix(in srgb, var(--color-danger) 20%, var(--color-border))"
                    : "color-mix(in srgb, var(--color-warning) 20%, var(--color-border))"}`,
                }}
              >
                <i
                  className={`${issue.severity === "error" ? "ri-error-warning-line" : "ri-alert-line"} text-[10px] mt-0.5 flex-shrink-0`}
                  style={{ color: issue.severity === "error" ? "var(--color-danger)" : "var(--color-warning)" }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-semibold leading-relaxed" style={{ color: issue.severity === "error" ? "var(--color-danger)" : "var(--color-warning)" }}>
                    {issue.message}
                  </p>
                  {issue.fix && (
                    <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                      Fix: {issue.fix}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2 pt-2">
          <button
            onClick={handleApply}
            disabled={voltageMismatch && topologyIssues.some((i) => i.severity === "error")}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: "var(--color-success)" }}
          >
            {isPreAdd ? "View Summary" : "Apply Configuration"}
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
            style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
          >
            {isPreAdd ? "Cancel" : "Close"}
          </button>
        </div>
      </div>
    </div>
  );
}