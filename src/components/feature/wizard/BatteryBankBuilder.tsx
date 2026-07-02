/**
 * BatteryBankBuilder — Visual series/parallel battery bank configurator
 *
 * Shows a visual diagram of the battery bank configuration:
 * - Series: voltage adds up, Ah stays same
 * - Parallel: Ah adds up, voltage stays same
 * - Series-Parallel: both multiply
 *
 * Live calculations: bank voltage, total Ah, usable Wh, max discharge A
 */

import { useState, useCallback } from "react";
import {
  type AtomicBattery,
  batteryBankVoltage,
  batteryTotalAh,
  batteryUsableWh,
  batteryBankMaxDischargeA,
  batteryBankMaxChargeA,
  batteryDischargeSpecSource,
} from "@/lib/atomicComponents";

interface BatteryBankBuilderProps {
  batteries: AtomicBattery[];
  systemVoltage: number;
  onChange: (batteries: AtomicBattery[]) => void;
}

function fmtWh(wh: number): string {
  return wh >= 1000 ? `${(wh / 1000).toFixed(1)}kWh` : `${Math.round(wh)}Wh`;
}

/* ── Visual bank diagram ─────────────────────────────────────────────────── */
function BankDiagram({ battery }: { battery: AtomicBattery }) {
  const series = battery.seriesCount;
  const parallel = battery.parallelCount;
  const bankV = batteryBankVoltage(battery);
  const totalAh = batteryTotalAh(battery);

  // Show up to 4x4 grid
  const displaySeries = Math.min(series, 4);
  const displayParallel = Math.min(parallel, 4);

  return (
    <div className="rounded-xl p-3" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
          Bank diagram
        </span>
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-bold" style={{ color: "var(--color-learn)" }}>
            {bankV}V · {totalAh}Ah
          </span>
          <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {fmtWh(batteryUsableWh(battery))} usable
          </span>
        </div>
      </div>

      {/* Grid of battery cells */}
      <div className="flex flex-col gap-1">
        {Array.from({ length: displayParallel }, (_, pIdx) => (
          <div key={pIdx} className="flex items-center gap-1">
            {/* Parallel bus line */}
            <div className="w-2 h-px" style={{ background: "var(--color-learn)" }} />
            {Array.from({ length: displaySeries }, (_, sIdx) => (
              <div key={sIdx} className="flex items-center gap-0.5">
                {/* Battery cell */}
                <div
                  className="flex flex-col items-center justify-center rounded text-[8px] font-bold"
                  style={{
                    width: "36px",
                    height: "24px",
                    background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))",
                    border: "1px solid color-mix(in srgb, var(--color-learn) 30%, var(--color-border))",
                    color: "var(--color-learn)",
                  }}
                >
                  <span>{battery.nominalVoltage}V</span>
                  <span style={{ color: "var(--color-ink-faint)" }}>{battery.nominalAh}Ah</span>
                </div>
                {/* Series connector */}
                {sIdx < displaySeries - 1 && (
                  <div className="w-2 h-px" style={{ background: "var(--color-ink-faint)" }} />
                )}
              </div>
            ))}
            {series > 4 && (
              <span className="text-[9px] ml-1" style={{ color: "var(--color-ink-faint)" }}>+{series - 4}</span>
            )}
            {/* Parallel bus line */}
            <div className="w-2 h-px" style={{ background: "var(--color-learn)" }} />
          </div>
        ))}
        {parallel > 4 && (
          <p className="text-[9px] text-center mt-1" style={{ color: "var(--color-ink-faint)" }}>
            +{parallel - 4} more strings
          </p>
        )}
      </div>

      {/* Config labels */}
      <div className="flex items-center gap-3 mt-2">
        {series > 1 && (
          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))", color: "var(--color-learn)" }}>
            {series}S — {battery.nominalVoltage * series}V
          </span>
        )}
        {parallel > 1 && (
          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))", color: "var(--color-build)" }}>
            {parallel}P — {battery.nominalAh * parallel}Ah
          </span>
        )}
        {series === 1 && parallel === 1 && (
          <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Single battery</span>
        )}
      </div>
    </div>
  );
}

/* ── Battery row editor ─────────────────────────────────────────────────── */
function BatteryRow({
  battery,
  systemVoltage,
  onUpdate,
  onRemove,
}: {
  battery: AtomicBattery;
  systemVoltage: number;
  onUpdate: (updated: AtomicBattery) => void;
  onRemove: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const bankV = batteryBankVoltage(battery);
  const totalAh = batteryTotalAh(battery);
  const usableWh = batteryUsableWh(battery);
  const maxDischarge = batteryBankMaxDischargeA(battery);
  const maxCharge = batteryBankMaxChargeA(battery);
  const voltageMismatch = bankV !== systemVoltage;

  return (
    <div
      className="rounded-xl border overflow-hidden mb-2"
      style={{
        background: "var(--color-surface-alt)",
        borderColor: voltageMismatch ? "color-mix(in srgb, var(--color-danger) 30%, var(--color-border))" : "var(--color-surface-border)",
      }}
    >
      {/* Header row */}
      <div className="flex items-center gap-2 px-3 py-2.5">
        <div
          className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" }}
        >
          <i className="ri-battery-2-charge-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
            {battery.brand} {battery.model}
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {battery.qty}x {battery.nominalAh}Ah {battery.chemistry.toUpperCase()} · {bankV}V · {totalAh}Ah total
            {voltageMismatch && (
              <span style={{ color: "var(--color-danger)" }}> · ⚠️ Voltage mismatch</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={() => setExpanded(!expanded)}
            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ background: "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))", color: "var(--color-learn)" }}
          >
            <i className={`ri-${expanded ? "arrow-up-s-line" : "settings-3-line"} text-[10px]`} />
          </button>
          <button
            onClick={onRemove}
            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ background: "color-mix(in srgb, var(--color-danger) 6%, var(--color-surface))", color: "var(--color-danger)" }}
          >
            <i className="ri-delete-bin-line text-[10px]" />
          </button>
        </div>
      </div>

      {/* Expanded config */}
      {expanded && (
        <div className="px-3 pb-3 space-y-3" style={{ borderTop: "1px dashed var(--color-border)" }}>
          <div className="pt-2">
            <BankDiagram battery={battery} />
          </div>

          {/* Series / Parallel controls */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
                In series (voltage ×)
              </label>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onUpdate({ ...battery, seriesCount: Math.max(1, battery.seriesCount - 1) })}
                  className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer border"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                >
                  <i className="ri-subtract-line text-[10px]" />
                </button>
                <span className="flex-1 text-center text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                  {battery.seriesCount}
                </span>
                <button
                  onClick={() => onUpdate({ ...battery, seriesCount: battery.seriesCount + 1 })}
                  className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer border"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                >
                  <i className="ri-add-line text-[10px]" />
                </button>
              </div>
              <p className="text-[9px] mt-1 text-center" style={{ color: "var(--color-learn)" }}>
                = {battery.nominalVoltage * battery.seriesCount}V
              </p>
            </div>

            <div>
              <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
                Parallel strings (Ah ×)
              </label>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onUpdate({ ...battery, parallelCount: Math.max(1, battery.parallelCount - 1) })}
                  className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer border"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                >
                  <i className="ri-subtract-line text-[10px]" />
                </button>
                <span className="flex-1 text-center text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                  {battery.parallelCount}
                </span>
                <button
                  onClick={() => onUpdate({ ...battery, parallelCount: battery.parallelCount + 1 })}
                  className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer border"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                >
                  <i className="ri-add-line text-[10px]" />
                </button>
              </div>
              <p className="text-[9px] mt-1 text-center" style={{ color: "var(--color-build)" }}>
                = {battery.nominalAh * battery.parallelCount}Ah
              </p>
            </div>
          </div>

          {/* Chemistry selector */}
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
              Chemistry
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(["lifepo4", "agm", "gel", "lead-acid"] as AtomicBattery["chemistry"][]).map((chem) => (
                <button
                  key={chem}
                  onClick={() => onUpdate({ ...battery, chemistry: chem })}
                  className="py-1.5 rounded-lg text-[10px] font-bold cursor-pointer transition-all border"
                  style={{
                    background: battery.chemistry === chem
                      ? "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))"
                      : "var(--color-surface-alt)",
                    borderColor: battery.chemistry === chem
                      ? "color-mix(in srgb, var(--color-learn) 30%, var(--color-border))"
                      : "var(--color-surface-border)",
                    color: battery.chemistry === chem ? "var(--color-learn)" : "var(--color-ink-muted)",
                  }}
                >
                  {chem === "lifepo4" ? "LiFePO4" : chem.toUpperCase()}
                </button>
              ))}
            </div>
            <p className="text-[9px] mt-1.5" style={{ color: "var(--color-ink-faint)" }}>
              {battery.chemistry === "lifepo4" ? "90% usable DoD" : "50% usable DoD — lead chemistry"}
            </p>
          </div>

          {/* Performance summary */}
          <div className="rounded-xl p-2.5" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
              Bank performance
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="flex items-center gap-1">
                  <p className="text-xs font-black" style={{ color: "var(--color-ink)" }}>{maxDischarge}A</p>
                  {batteryDischargeSpecSource(battery) === "db" ? (
                    <span className="text-[7px] font-bold px-1 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))", color: "var(--color-success)" }}>verified</span>
                  ) : (
                    <span className="text-[7px] font-bold px-1 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)" }}>~est</span>
                  )}
                </div>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Max discharge</p>
              </div>
              <div>
                <p className="text-xs font-black" style={{ color: "var(--color-ink)" }}>{maxCharge}A</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Max charge rate</p>
              </div>
              <div>
                <p className="text-xs font-black" style={{ color: "var(--color-learn)" }}>{fmtWh(usableWh)}</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Usable energy</p>
              </div>
              <div>
                <p className="text-xs font-black" style={{ color: "var(--color-ink)" }}>{bankV}V</p>
                <p className="text-[9px]" style={{ color: voltageMismatch ? "var(--color-danger)" : "var(--color-ink-faint)" }}>
                  {voltageMismatch ? "⚠️ Mismatch!" : "Bank voltage"}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Main component ─────────────────────────────────────────────────────────── */
export default function BatteryBankBuilder({
  batteries,
  systemVoltage,
  onChange,
}: BatteryBankBuilderProps) {
  const handleUpdate = useCallback((id: string, updated: AtomicBattery) => {
    onChange(batteries.map((b) => b.id === id ? updated : b));
  }, [batteries, onChange]);

  const handleRemove = useCallback((id: string) => {
    onChange(batteries.filter((b) => b.id !== id));
  }, [batteries, onChange]);

  if (batteries.length === 0) {
    return (
      <div className="py-3 text-center">
        <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
          No batteries added yet. Use the + button above to search the database.
        </p>
      </div>
    );
  }

  // Bank totals
  const totalAh = batteries.reduce((s, b) => s + batteryTotalAh(b), 0);
  const totalUsableWh = batteries.reduce((s, b) => s + batteryUsableWh(b), 0);
  const totalMaxDischarge = batteries.reduce((s, b) => s + batteryBankMaxDischargeA(b), 0);

  return (
    <div>
      {batteries.map((bat) => (
        <BatteryRow
          key={bat.id}
          battery={bat}
          systemVoltage={systemVoltage}
          onUpdate={(updated) => handleUpdate(bat.id, updated)}
          onRemove={() => handleRemove(bat.id)}
        />
      ))}

      {/* Bank totals */}
      {batteries.length > 1 && (
        <div
          className="rounded-xl p-3 mt-2"
          style={{
            background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))",
            border: "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-border))",
          }}
        >
          <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-learn)" }}>
            Combined bank
          </p>
          <div className="flex items-center gap-4">
            <div>
              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{totalAh}Ah</p>
              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Total capacity</p>
            </div>
            <div>
              <p className="text-sm font-black" style={{ color: "var(--color-learn)" }}>{fmtWh(totalUsableWh)}</p>
              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Usable energy</p>
            </div>
            <div>
              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{totalMaxDischarge}A</p>
              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Max discharge</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}