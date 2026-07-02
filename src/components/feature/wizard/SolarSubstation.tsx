/**
 * SolarSubstation — Visual solar array + charge controller topology
 *
 * Shows:
 * - Each array with series/parallel config, tilt/direction, spec vs actual watts
 * - Each controller with linked arrays
 * - Compatibility checks (Voc, current, clipping)
 * - Drag-to-link arrays to controllers (click-based)
 *
 * Spec vs Actual watts:
 * - Spec: what's printed on the label (STC)
 * - Actual: estimated real output based on location, tilt, season, irradiance
 */

import { useState, useCallback } from "react";
import {
  type AtomicSolarArray,
  type AtomicChargeController,
  arrayTotalW,
  checkArrayControllerCompat,
} from "@/lib/atomicComponents";

interface SolarSubstationProps {
  arrays: AtomicSolarArray[];
  controllers: AtomicChargeController[];
  systemVoltage: number;
  selectedRegion: { label: string; sunHours: number; lat?: number; lon?: number } | null;
  onArraysChange: (arrays: AtomicSolarArray[]) => void;
  onControllersChange: (controllers: AtomicChargeController[]) => void;
  onAddArray: () => void;
  onAddController: () => void;
}

/* ── Actual watts estimation ─────────────────────────────────────────────── */
function estimateActualWatts(
  specW: number,
  tiltAngle: number | null,
  azimuth: number | null,
  sunHours: number,
  lat: number | null,
): { minW: number; maxW: number; avgW: number } {
  // Temperature derating: panels lose ~0.4%/°C above 25°C
  // Assume 20°C above ambient on hot day = 8% loss
  const tempDerate = 0.92;

  // Tilt efficiency: optimal tilt = latitude, flat = ~85% of optimal
  let tiltFactor = 0.85;
  if (tiltAngle !== null && lat !== null) {
    const optimalTilt = Math.abs(lat);
    const diff = Math.abs(tiltAngle - optimalTilt);
    tiltFactor = Math.max(0.7, 1 - (diff / 90) * 0.3);
  }

  // Azimuth factor: south-facing (180° NH, 0° SH) = 1.0, east/west = 0.85, north = 0.7
  let azimuthFactor = 0.85;
  if (azimuth !== null && lat !== null) {
    const optimalAz = lat >= 0 ? 180 : 0;
    const diff = Math.abs(azimuth - optimalAz);
    const normalizedDiff = Math.min(diff, 360 - diff);
    azimuthFactor = Math.max(0.7, 1 - (normalizedDiff / 180) * 0.3);
  }

  // System losses: wiring, MPPT efficiency, etc. ~15%
  const systemLoss = 0.85;

  const avgFactor = tempDerate * tiltFactor * azimuthFactor * systemLoss;
  const minFactor = avgFactor * 0.7; // winter / cloudy
  const maxFactor = Math.min(avgFactor * 1.1, 0.95); // peak summer

  return {
    minW: Math.round(specW * minFactor),
    maxW: Math.round(specW * maxFactor),
    avgW: Math.round(specW * avgFactor),
  };
}

/* ── Tilt direction labels ─────────────────────────────────────────────── */
const DIRECTION_LABELS: Record<number, string> = {
  0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW",
};

function getDirectionLabel(azimuth: number): string {
  const rounded = Math.round(azimuth / 45) * 45;
  return DIRECTION_LABELS[rounded % 360] ?? `${azimuth}°`;
}

/* ── Array card ─────────────────────────────────────────────────────────── */
function ArrayCard({
  array,
  controllers,
  systemVoltage,
  selectedRegion,
  onUpdate,
  onRemove,
  onLinkController,
}: {
  array: AtomicSolarArray;
  controllers: AtomicChargeController[];
  systemVoltage: number;
  selectedRegion: { label: string; sunHours: number; lat?: number; lon?: number } | null;
  onUpdate: (updated: AtomicSolarArray) => void;
  onRemove: () => void;
  onLinkController: (controllerId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const specW = arrayTotalW(array);
  const lat = selectedRegion?.lat ?? null;
  const sunHours = selectedRegion?.sunHours ?? 5;
  const actual = estimateActualWatts(specW, array.tiltAngle, array.azimuth, sunHours, lat);

  // Series voltage
  const seriesVoc = array.voc != null ? array.voc * array.seriesCount : null;
  const seriesVmp = array.vmp != null ? array.vmp * array.seriesCount : null;
  const parallelIsc = array.isc != null ? array.isc * array.parallelCount : null;

  // Linked controllers
  const linkedControllers = controllers.filter((c) => c.sourceSolarArrayIds.includes(array.id));

  // Optimal tilt suggestion
  const optimalTilt = lat != null ? Math.round(Math.abs(lat)) : null;
  const optimalAzimuth = lat != null ? (lat >= 0 ? 180 : 0) : null;
  const optimalAzLabel = optimalAzimuth != null ? getDirectionLabel(optimalAzimuth) : null;

  return (
    <div
      className="rounded-xl border overflow-hidden mb-2"
      style={{
        background: "var(--color-surface-alt)",
        borderColor: "var(--color-surface-border)",
      }}
    >
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2.5">
        <div
          className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: "color-mix(in srgb, var(--color-build) 12%, var(--color-surface))" }}
        >
          <i className="ri-sun-line text-sm" style={{ color: "var(--color-build)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
            {array.name || `${array.brand} ${array.model}`}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-[10px] font-bold" style={{ color: "var(--color-build)" }}>
              {specW}W spec
            </span>
            <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>·</span>
            <span className="text-[10px] font-bold" style={{ color: "var(--color-success)" }}>
              ~{actual.minW}–{actual.maxW}W actual
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={() => setExpanded(!expanded)}
            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ background: "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))", color: "var(--color-build)" }}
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
            {/* Array name */}
            <input
              type="text"
              value={array.name}
              onChange={(e) => onUpdate({ ...array, name: e.target.value })}
              placeholder="Array name (e.g. Roof panels, Portable blanket)"
              className="w-full rounded-lg px-3 py-2 text-xs border outline-none mb-2"
              style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />

            {/* Qty + Series + Parallel */}
            <div className="grid grid-cols-3 gap-2 mb-2">
              <div>
                <label className="text-[9px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Panels</label>
                <div className="flex items-center gap-1">
                  <button onClick={() => onUpdate({ ...array, qty: Math.max(1, array.qty - 1) })} className="w-6 h-7 flex items-center justify-center rounded border cursor-pointer" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
                    <i className="ri-subtract-line text-[9px]" />
                  </button>
                  <span className="flex-1 text-center text-xs font-bold" style={{ color: "var(--color-ink)" }}>{array.qty}</span>
                  <button onClick={() => onUpdate({ ...array, qty: array.qty + 1 })} className="w-6 h-7 flex items-center justify-center rounded border cursor-pointer" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
                    <i className="ri-add-line text-[9px]" />
                  </button>
                </div>
              </div>
              <div>
                <label className="text-[9px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Series</label>
                <div className="flex items-center gap-1">
                  <button onClick={() => onUpdate({ ...array, seriesCount: Math.max(1, array.seriesCount - 1) })} className="w-6 h-7 flex items-center justify-center rounded border cursor-pointer" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
                    <i className="ri-subtract-line text-[9px]" />
                  </button>
                  <span className="flex-1 text-center text-xs font-bold" style={{ color: "var(--color-ink)" }}>{array.seriesCount}</span>
                  <button onClick={() => onUpdate({ ...array, seriesCount: array.seriesCount + 1 })} className="w-6 h-7 flex items-center justify-center rounded border cursor-pointer" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
                    <i className="ri-add-line text-[9px]" />
                  </button>
                </div>
              </div>
              <div>
                <label className="text-[9px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--color-ink-faint)" }}>Parallel</label>
                <div className="flex items-center gap-1">
                  <button onClick={() => onUpdate({ ...array, parallelCount: Math.max(1, array.parallelCount - 1) })} className="w-6 h-7 flex items-center justify-center rounded border cursor-pointer" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
                    <i className="ri-subtract-line text-[9px]" />
                  </button>
                  <span className="flex-1 text-center text-xs font-bold" style={{ color: "var(--color-ink)" }}>{array.parallelCount}</span>
                  <button onClick={() => onUpdate({ ...array, parallelCount: array.parallelCount + 1 })} className="w-6 h-7 flex items-center justify-center rounded border cursor-pointer" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>
                    <i className="ri-add-line text-[9px]" />
                  </button>
                </div>
              </div>
            </div>

            {/* String specs */}
            {(seriesVoc || seriesVmp || parallelIsc) && (
              <div className="rounded-lg p-2 mb-2" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
                <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>String specs</p>
                <div className="flex flex-wrap gap-3">
                  {seriesVoc && <div><p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{seriesVoc.toFixed(1)}V</p><p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Voc (series)</p></div>}
                  {seriesVmp && <div><p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{seriesVmp.toFixed(1)}V</p><p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Vmp (series)</p></div>}
                  {parallelIsc && <div><p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{parallelIsc.toFixed(1)}A</p><p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Isc (parallel)</p></div>}
                </div>
              </div>
            )}

            {/* Tilt + Direction */}
            <div className="grid grid-cols-2 gap-2 mb-2">
              <div>
                <label className="text-[9px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--color-ink-faint)" }}>
                  Tilt angle
                  {optimalTilt != null && (
                    <span className="ml-1 font-normal" style={{ color: "var(--color-learn)" }}>
                      (optimal: {optimalTilt}°)
                    </span>
                  )}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={90}
                    step={5}
                    value={array.tiltAngle ?? optimalTilt ?? 15}
                    onChange={(e) => onUpdate({ ...array, tiltAngle: parseInt(e.target.value, 10) })}
                    className="flex-1 cursor-pointer"
                    style={{ accentColor: "var(--color-build)" }}
                  />
                  <span className="text-xs font-bold w-8 text-right" style={{ color: "var(--color-ink)" }}>
                    {array.tiltAngle ?? optimalTilt ?? 15}°
                  </span>
                </div>
                <div className="flex justify-between text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                  <span>Flat</span>
                  <span>Vertical</span>
                </div>
              </div>

              <div>
                <label className="text-[9px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "var(--color-ink-faint)" }}>
                  Direction
                  {optimalAzLabel && (
                    <span className="ml-1 font-normal" style={{ color: "var(--color-learn)" }}>
                      (optimal: {optimalAzLabel})
                    </span>
                  )}
                </label>
                <select
                  value={array.azimuth ?? optimalAzimuth ?? 180}
                  onChange={(e) => onUpdate({ ...array, azimuth: parseInt(e.target.value, 10) })}
                  className="w-full rounded-lg px-2 py-1.5 text-xs border outline-none"
                  style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
                >
                  <option value={0}>North (0°)</option>
                  <option value={45}>NE (45°)</option>
                  <option value={90}>East (90°)</option>
                  <option value={135}>SE (135°)</option>
                  <option value={180}>South (180°)</option>
                  <option value={225}>SW (225°)</option>
                  <option value={270}>West (270°)</option>
                  <option value={315}>NW (315°)</option>
                </select>
              </div>
            </div>

            {/* Spec vs Actual */}
            <div
              className="rounded-xl p-3"
              style={{
                background: "color-mix(in srgb, var(--color-build) 5%, var(--color-surface))",
                border: "1px solid color-mix(in srgb, var(--color-build) 15%, var(--color-border))",
              }}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-build)" }}>
                  Spec vs actual
                </span>
                {selectedRegion && (
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                    {selectedRegion.label} · {sunHours}h sun
                  </span>
                )}
              </div>
              <div className="flex items-center gap-4">
                <div>
                  <p className="text-sm font-black" style={{ color: "var(--color-build)" }}>{specW}W</p>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Label (STC)</p>
                </div>
                <i className="ri-arrow-right-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
                <div>
                  <p className="text-sm font-black" style={{ color: "var(--color-success)" }}>
                    ~{actual.minW}–{actual.maxW}W
                  </p>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Real output range</p>
                </div>
              </div>
              <p className="text-[9px] mt-1.5 leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
                Most solar calculators show the label watt. We show what you&apos;ll actually see — accounting for temperature, tilt, direction, and system losses.
              </p>
            </div>

            {/* Link to controllers */}
            {controllers.length > 0 && (
              <div className="mt-2">
                <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                  Which controller handles this array?
                </p>
                <div className="space-y-1">
                  {controllers.map((ctrl) => {
                    const linked = ctrl.sourceSolarArrayIds.includes(array.id);
                    const compat = checkArrayControllerCompat(array, ctrl, systemVoltage);
                    return (
                      <button
                        key={ctrl.id}
                        onClick={() => onLinkController(ctrl.id)}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[11px] font-semibold cursor-pointer transition-all border"
                        style={{
                          background: linked ? "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))" : "var(--color-surface-alt)",
                          borderColor: linked
                            ? "color-mix(in srgb, var(--color-success) 22%, var(--color-border))"
                            : !compat.ok
                              ? "color-mix(in srgb, var(--color-danger) 22%, var(--color-border))"
                              : "var(--color-surface-border)",
                          color: linked ? "var(--color-success)" : "var(--color-ink-muted)",
                        }}
                      >
                        <i className={`ri-${linked ? "check-fill" : "checkbox-blank-circle-line"} text-[10px]`} />
                        <span className="flex-1 text-left">{ctrl.brand} {ctrl.model} ({ctrl.maxChargeA}A)</span>
                        {!compat.ok && (
                          <span className="text-[9px] font-bold" style={{ color: "var(--color-danger)" }}>
                            ⚠️ Incompatible
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Main component ─────────────────────────────────────────────────────────── */
export default function SolarSubstation({
  arrays,
  controllers,
  systemVoltage,
  selectedRegion,
  onArraysChange,
  onControllersChange,
  onAddArray,
  onAddController,
}: SolarSubstationProps) {
  const handleArrayUpdate = useCallback((id: string, updated: AtomicSolarArray) => {
    onArraysChange(arrays.map((a) => a.id === id ? updated : a));
  }, [arrays, onArraysChange]);

  const handleArrayRemove = useCallback((id: string) => {
    onArraysChange(arrays.filter((a) => a.id !== id));
    // Also unlink from controllers
    onControllersChange(controllers.map((c) => ({
      ...c,
      sourceSolarArrayIds: c.sourceSolarArrayIds.filter((aid) => aid !== id),
    })));
  }, [arrays, controllers, onArraysChange, onControllersChange]);

  const handleLinkController = useCallback((arrayId: string, controllerId: string) => {
    onControllersChange(controllers.map((c) => {
      if (c.id !== controllerId) return c;
      const linked = c.sourceSolarArrayIds.includes(arrayId);
      return {
        ...c,
        sourceSolarArrayIds: linked
          ? c.sourceSolarArrayIds.filter((id) => id !== arrayId)
          : [...c.sourceSolarArrayIds, arrayId],
      };
    }));
  }, [controllers, onControllersChange]);

  if (arrays.length === 0 && controllers.length === 0) {
    return (
      <div className="py-3 text-center">
        <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
          No solar arrays added yet. Use the + button above to search the database.
        </p>
      </div>
    );
  }

  const totalSpecW = arrays.reduce((s, a) => s + arrayTotalW(a), 0);
  const sunHours = selectedRegion?.sunHours ?? 5;
  const lat = selectedRegion?.lat ?? null;

  // Estimated actual range across all arrays
  const totalActualMin = arrays.reduce((s, a) => {
    const est = estimateActualWatts(arrayTotalW(a), a.tiltAngle, a.azimuth, sunHours, lat);
    return s + est.minW;
  }, 0);
  const totalActualMax = arrays.reduce((s, a) => {
    const est = estimateActualWatts(arrayTotalW(a), a.tiltAngle, a.azimuth, sunHours, lat);
    return s + est.maxW;
  }, 0);

  return (
    <div>
      {/* Arrays */}
      {arrays.map((arr) => (
        <ArrayCard
          key={arr.id}
          array={arr}
          controllers={controllers}
          systemVoltage={systemVoltage}
          selectedRegion={selectedRegion}
          onUpdate={(updated) => handleArrayUpdate(arr.id, updated)}
          onRemove={() => handleArrayRemove(arr.id)}
          onLinkController={(ctrlId) => handleLinkController(arr.id, ctrlId)}
        />
      ))}

      {/* Add array button */}
      <button
        onClick={onAddArray}
        className="w-full flex items-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold border border-dashed cursor-pointer transition-all hover:opacity-80 mb-3"
        style={{ borderColor: "var(--color-build)", color: "var(--color-build)", background: "color-mix(in srgb, var(--color-build) 4%, var(--color-surface))" }}
      >
        <i className="ri-add-line" /> Add another array (roof, portable, ground)
      </button>

      {/* Total summary */}
      {arrays.length > 0 && (
        <div
          className="rounded-xl p-3 mb-3"
          style={{
            background: "color-mix(in srgb, var(--color-build) 5%, var(--color-surface))",
            border: "1px solid color-mix(in srgb, var(--color-build) 15%, var(--color-border))",
          }}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                Total: {totalSpecW}W spec
              </p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                ~{totalActualMin}–{totalActualMax}W actual at {selectedRegion?.label ?? "your location"}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-bold" style={{ color: "var(--color-success)" }}>
                ~{Math.round(totalActualMin * sunHours)}–{Math.round(totalActualMax * sunHours)}Wh/day
              </p>
              <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                at {sunHours}h peak sun
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Add controller button */}
      {arrays.length > 0 && (
        <button
          onClick={onAddController}
          className="w-full flex items-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold border border-dashed cursor-pointer transition-all hover:opacity-80"
          style={{ borderColor: "var(--color-success)", color: "var(--color-success)", background: "color-mix(in srgb, var(--color-success) 4%, var(--color-surface))" }}
        >
          <i className="ri-add-line" /> Add charge controller (MPPT / dual charger)
        </button>
      )}
    </div>
  );
}