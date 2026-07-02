/**
 * RigHardwareTab — Diagnostics for the rig
 *
 * Shows BMS, cable tests, thermal scans, and digital twin.
 * Handles empty cable run state gracefully.
 * Simulated Bluetooth BMS pairing removed — BMS shows "Not connected" state until real data is wired.
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import { useToast } from "@/contexts/ToastContext";
import SkeletonCard from "@/components/feature/SkeletonCard";
import ProgressRing from "@/components/base/ProgressRing";
import DigitalTwinBadge from "@/components/feature/DigitalTwinBadge";
import PushNotificationSetup from "@/components/feature/PushNotificationSetup";

// ── Types ────────────────────────────────────────────────────────────────────

interface BMSReading {
  voltage: number;
  current: number;
  soc: number;
  temperature: number;
  cellMinV: number;
  cellMaxV: number;
  cycleCount: number;
  timestamp: Date;
}

interface CableRunTest {
  runId: string;
  label: string;
  from: string;
  to: string;
  lengthM: number;
  sizeMm2: number;
  calculatedOhms: number;
  measuredOhms: number | null;
  status: "good" | "fair" | "poor" | "unmeasured";
  deviation: number;
}

interface ThermalSpot {
  id: string;
  nodeId: string;
  nodeLabel: string;
  temp: number;
  delta: number;
  severity: "critical" | "warning" | "info";
}

interface HardwareHealth {
  bmsConnected: boolean;
  cableTested: number;
  cableTotal: number;
  thermalScanned: boolean;
  overallScore: number;
}

interface Props {
  systemId: string;
  expectedVoltage: number;
  cableRuns?: Array<{ id: string; label: string; from: string; to: string; lengthM: number; sizeMm2: number }>;
  nodeTypes: Array<{ id: string; type: "battery" | "solar" | "mppt" | "inverter" | "dcdc" | "load" | "alternator" | "shore" | "generator"; label: string }>;
}

// ── Resistivity constant ─────────────────────────────────────────────────────
const COPPER_RHO = 1.72e-8; // Ω·m

function calculateResistance(lengthM: number, sizeMm2: number): number {
  return (COPPER_RHO * lengthM) / (sizeMm2 * 1e-6);
}

// ── BMS Gauge Cluster ──────────────────────────────────────────────────────

function BMSGaugeCluster({
  reading,
  expectedVoltage,
}: {
  reading: BMSReading | null;
  expectedVoltage: number;
}) {
  const palette = usePalette();
  const voltageDiff = reading ? Math.abs(reading.voltage - expectedVoltage) : 0;
  const voltageOk = voltageDiff < 0.5;

  if (!reading) {
    return (
      <div className="rounded-2xl border p-6 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}>
          <i className="ri-bluetooth-line text-xl" style={{ color: "var(--color-learn)" }} />
        </div>
        <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No BMS connected</p>
        <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Connect a Victron, Renogy or JBD BMS to see live voltage, SOC and temperature.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Main SOC Ring */}
      <div className="rounded-2xl border p-5 flex items-center gap-5" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="flex-shrink-0">
          <ProgressRing
            progress={reading.soc}
            size={96}
            strokeWidth={8}
            color={reading.soc > 50 ? "var(--color-success)" : reading.soc > 30 ? "var(--color-warning)" : "var(--color-danger)"}
            bgColor="var(--color-surface-subtle)"
          />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--color-ink-faint)" }}>State of Charge</p>
          <p className="text-3xl font-black" style={{ color: reading.soc > 50 ? "var(--color-success)" : reading.soc > 30 ? "var(--color-warning)" : "var(--color-danger)" }}>
            {reading.soc}%
          </p>
          <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
            {reading.soc > 80 ? "Fully charged — ready for anything"
              : reading.soc > 50 ? "Good charge level"
              : reading.soc > 30 ? "Consider charging soon"
              : "Low charge — charge now"}
          </p>
        </div>
      </div>

      {/* Four mini gauges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MiniGauge
          icon="ri-flashlight-line"
          label="Voltage"
          value={`${reading.voltage.toFixed(2)}V`}
          sub={`Expected ${expectedVoltage}V`}
          color={voltageOk ? "var(--color-success)" : "var(--color-danger)"}
          ok={voltageOk}
        />
        <MiniGauge
          icon="ri-arrow-right-line"
          label="Current"
          value={`${reading.current.toFixed(1)}A`}
          sub={reading.current > 0 ? "Charging" : "Discharging"}
          color={reading.current > 0 ? "var(--color-success)" : "var(--color-info)"}
          ok
        />
        <MiniGauge
          icon="ri-temp-hot-line"
          label="Temperature"
          value={`${reading.temperature}°C`}
          sub={reading.temperature > 35 ? "Warm — check ventilation" : "Normal"}
          color={reading.temperature > 40 ? "var(--color-danger)" : reading.temperature > 35 ? "var(--color-warning)" : "var(--color-success)"}
          ok={reading.temperature <= 40}
        />
        <MiniGauge
          icon="ri-loop-left-line"
          label="Cycles"
          value={`${reading.cycleCount}`}
          sub={reading.cycleCount < 100 ? "New pack" : reading.cycleCount < 500 ? "Healthy" : "Aging"}
          color={reading.cycleCount < 500 ? "var(--color-success)" : "var(--color-warning)"}
          ok={reading.cycleCount < 1000}
        />
      </div>

      {/* Cell balance */}
      <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Cell Balance</p>
          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
            style={{
              background: (reading.cellMaxV - reading.cellMinV) > 0.05 ? "color-mix(in srgb, var(--color-danger) 10%, transparent)" : "color-mix(in srgb, var(--color-success) 10%, transparent)",
              color: (reading.cellMaxV - reading.cellMinV) > 0.05 ? "var(--color-danger)" : "var(--color-success)",
            }}
          >
            {(reading.cellMaxV - reading.cellMinV) > 0.05 ? "Unbalanced" : "Balanced"}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="text-center">
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Min Cell</p>
            <p className="text-base font-bold" style={{ color: "var(--color-ink)" }}>{reading.cellMinV.toFixed(3)}V</p>
          </div>
          <div className="text-center">
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Max Cell</p>
            <p className="text-base font-bold" style={{ color: "var(--color-ink)" }}>{reading.cellMaxV.toFixed(3)}V</p>
          </div>
          <div className="text-center">
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Delta</p>
            <p className="text-base font-bold" style={{ color: (reading.cellMaxV - reading.cellMinV) > 0.05 ? "var(--color-danger)" : "var(--color-success)" }}>
              {(reading.cellMaxV - reading.cellMinV).toFixed(3)}V
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniGauge({ icon, label, value, sub, color, ok }: {
  icon: string; label: string; value: string; sub: string; color: string; ok: boolean;
}) {
  return (
    <div className="rounded-xl border p-3 text-center" style={{ background: "var(--color-card)", borderColor: ok ? "var(--color-surface-border)" : `color-mix(in srgb, ${color} 30%, var(--color-surface-border))` }}>
      <div className="w-7 h-7 flex items-center justify-center rounded-lg mx-auto mb-2" style={{ background: `color-mix(in srgb, ${color} 10%, transparent)` }}>
        <i className={`${icon} text-sm`} style={{ color }} />
      </div>
      <p className="text-[9px] font-black uppercase tracking-wider mb-0.5" style={{ color: "var(--color-ink-faint)" }}>{label}</p>
      <p className="text-lg font-black" style={{ color }}>{value}</p>
      <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{sub}</p>
    </div>
  );
}

// ── Cable Resistance Comparison ──────────────────────────────────────────────

function CableResistanceComparison({ runs, onAddMeasurement }: {
  runs: CableRunTest[];
  onAddMeasurement: (runId: string, ohms: number) => void;
}) {
  const palette = usePalette();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [inputVal, setInputVal] = useState("");

  const measuredCount = runs.filter((r) => r.measuredOhms !== null).length;
  const poorCount = runs.filter((r) => r.status === "poor").length;

  return (
    <div className="space-y-3">
      {/* Header stats */}
      <div className="flex items-center gap-2">
        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", color: "var(--color-learn)" }}>
          {measuredCount}/{runs.length} measured
        </span>
        {poorCount > 0 && (
          <span className="text-[10px] px-2 py-0.5 rounded-full font-bold" style={{ background: "color-mix(in srgb, var(--color-danger) 10%, transparent)", color: "var(--color-danger)" }}>
            {poorCount} issue{poorCount > 1 ? "s" : ""}
          </span>
        )}
      </div>

      {/* Runs */}
      {runs.map((run) => (
        <div
          key={run.runId}
          className="rounded-xl border p-3"
          style={{
            background: "var(--color-card)",
            borderColor: run.status === "poor" ? "color-mix(in srgb, var(--color-danger) 20%, var(--color-surface-border))" : "var(--color-surface-border)",
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{run.label}</span>
                <StatusPill status={run.status} />
              </div>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                {run.from} → {run.to} · {run.lengthM}m · {run.sizeMm2}mm²
              </p>

              {run.measuredOhms !== null && (
                <div className="mt-2">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-subtle)" }}>
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, (run.measuredOhms / (run.calculatedOhms * 1.5)) * 100)}%`,
                          background: run.status === "good" ? "var(--color-success)" : run.status === "fair" ? "var(--color-warning)" : "var(--color-danger)",
                        }}
                      />
                    </div>
                    <span className="text-[9px] font-bold" style={{ color: run.status === "good" ? "var(--color-success)" : run.status === "fair" ? "var(--color-warning)" : "var(--color-danger)" }}>
                      {run.deviation > 0 ? "+" : ""}{run.deviation.toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                    <span>Calc: {(run.calculatedOhms * 1000).toFixed(2)}mΩ</span>
                    <span>Meas: {(run.measuredOhms * 1000).toFixed(2)}mΩ</span>
                  </div>
                </div>
              )}
            </div>

            {editingId === run.runId ? (
              <div className="flex items-center gap-1 flex-shrink-0">
                <input
                  type="number"
                  step="0.001"
                  placeholder="mΩ"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  className="w-20 px-2 py-1.5 rounded-lg text-xs border"
                  style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
                  autoFocus
                />
                <button
                  onClick={() => {
                    const val = parseFloat(inputVal);
                    if (!isNaN(val) && val > 0) {
                      onAddMeasurement(run.runId, val / 1000);
                      setEditingId(null);
                      setInputVal("");
                    }
                  }}
                  className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
                  style={{ background: "var(--color-learn)", color: "white" }}
                >
                  <i className="ri-check-line text-xs" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setEditingId(run.runId);
                  setInputVal(run.measuredOhms ? (run.measuredOhms * 1000).toFixed(2) : "");
                }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap border flex-shrink-0"
                style={{
                  background: run.measuredOhms ? "var(--color-surface-subtle)" : "var(--color-learn)",
                  borderColor: run.measuredOhms ? "var(--color-surface-border)" : "transparent",
                  color: run.measuredOhms ? "var(--color-ink-muted)" : "white",
                }}
              >
                <i className={run.measuredOhms ? "ri-edit-line" : "ri-add-line"} />
                {run.measuredOhms ? "Edit" : "Add"}
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function StatusPill({ status }: { status: CableRunTest["status"] }) {
  const cfg: Record<string, { bg: string; color: string; label: string }> = {
    unmeasured: { bg: "var(--color-surface-subtle)", color: "var(--color-ink-faint)", label: "Not measured" },
    good: { bg: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)", label: "Good" },
    fair: { bg: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)", label: "Fair" },
    poor: { bg: "color-mix(in srgb, var(--color-danger) 10%, transparent)", color: "var(--color-danger)", label: "Poor" },
  };
  const c = cfg[status];
  return (
    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: c.bg, color: c.color }}>
      {c.label}
    </span>
  );
}

// ── Thermal Overview ────────────────────────────────────────────────────────

function ThermalOverview({ spots }: { spots: ThermalSpot[] }) {
  const criticalCount = spots.filter((s) => s.severity === "critical").length;
  const warningCount = spots.filter((s) => s.severity === "warning").length;

  return (
    <div className="space-y-3">
      {spots.length === 0 ? null : (
        <>
          {/* Summary */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border p-3 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <p className="text-2xl font-black" style={{ color: "var(--color-ink)" }}>{spots.length}</p>
              <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Hot spots</p>
            </div>
            <div className="rounded-xl border p-3 text-center" style={{ background: "color-mix(in srgb, var(--color-danger) 5%, var(--color-card))", borderColor: "color-mix(in srgb, var(--color-danger) 15%, var(--color-surface-border))" }}>
              <p className="text-2xl font-black" style={{ color: "var(--color-danger)" }}>{criticalCount}</p>
              <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-danger)" }}>Critical</p>
            </div>
            <div className="rounded-xl border p-3 text-center" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-card))", borderColor: "color-mix(in srgb, var(--color-warning) 15%, var(--color-surface-border))" }}>
              <p className="text-2xl font-black" style={{ color: "var(--color-warning)" }}>{warningCount}</p>
              <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-warning)" }}>Warning</p>
            </div>
          </div>

          {/* Spot list */}
          {spots.map((spot) => {
            const sevColors = {
              critical: { border: "color-mix(in srgb, var(--color-danger) 20%, var(--color-surface-border))", color: "var(--color-danger)" },
              warning:  { border: "color-mix(in srgb, var(--color-warning) 20%, var(--color-surface-border))", color: "var(--color-warning)" },
              info:     { border: "color-mix(in srgb, var(--color-info) 15%, var(--color-surface-border))",    color: "var(--color-info)" },
            };
            const cfg = sevColors[spot.severity];
            return (
              <div
                key={spot.id}
                className="rounded-xl border p-3 flex items-center justify-between"
                style={{ background: "var(--color-card)", borderColor: cfg.border }}
              >
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 flex items-center justify-center rounded flex-shrink-0" style={{ background: `color-mix(in srgb, ${cfg.color} 15%, transparent)` }}>
                    <i className="ri-fire-line text-[10px]" style={{ color: cfg.color }} />
                  </div>
                  <div>
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{spot.nodeLabel}</p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>+{spot.delta.toFixed(1)}°C above ambient</p>
                  </div>
                </div>
                <p className="text-sm font-black" style={{ color: cfg.color }}>{spot.temp.toFixed(1)}°C</p>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

// ── Digital Twin Mini-Map ──────────────────────────────────────────────────

function DigitalTwinMap({
  systemId,
  nodeTypes,
}: {
  systemId: string;
  nodeTypes: Array<{ id: string; type: "battery" | "solar" | "mppt" | "inverter" | "dcdc" | "load" | "alternator" | "shore" | "generator"; label: string }>;
}) {
  return (
    <div className="rounded-2xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
      <div className="flex items-center justify-between mb-3">
        <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Digital Twin</p>
        <span className="flex items-center gap-1 text-[9px] font-bold" style={{ color: "var(--color-success)" }}>
          <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--color-success)" }} />
          Live
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {nodeTypes.map((node) => (
          <div
            key={node.id}
            className="rounded-xl border p-2.5 flex items-center gap-2"
            style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}
          >
            <NodeTypeIcon type={node.type} />
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-semibold truncate" style={{ color: "var(--color-ink)" }}>{node.label}</p>
              <DigitalTwinBadge systemId={systemId} nodeType={node.type} compact />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function NodeTypeIcon({ type }: { type: string }) {
  const icons: Record<string, string> = {
    battery: "ri-battery-2-charge-line",
    solar: "ri-sun-line",
    mppt: "ri-cpu-line",
    inverter: "ri-flashlight-line",
    dcdc: "ri-battery-charge-line",
    load: "ri-plug-2-line",
    alternator: "ri-car-line",
    shore: "ri-plug-2-line",
    generator: "ri-gas-station-line",
  };
  return (
    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
      <i className={`${icons[type] ?? "ri-question-line"} text-sm`} style={{ color: "var(--color-ink-faint)" }} />
    </div>
  );
}

// ── Health Score Ring ─────────────────────────────────────────────────────

function HealthScoreRing({ score }: { score: number }) {
  const color = score >= 80 ? "var(--color-success)" : score >= 60 ? "var(--color-warning)" : "var(--color-danger)";
  return (
    <div className="rounded-2xl border p-5 flex items-center gap-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
      <ProgressRing progress={score} size={72} strokeWidth={6} color={color} bgColor="var(--color-surface-subtle)" />
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--color-ink-faint)" }}>Diagnostics Health</p>
        <p className="text-xl font-black" style={{ color }}>{score}%</p>
        <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
          {score >= 80 ? "All systems nominal" : score >= 60 ? "Minor issues detected" : "Multiple issues require attention"}
        </p>
      </div>
    </div>
  );
}

// ── Main RigHardwareTab Component ───────────────────────────────────────

export default function RigHardwareTab({ systemId, expectedVoltage, cableRuns, nodeTypes }: Props) {
  const { user } = useAuth();
  const palette = usePalette();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [bmsConnected] = useState(false); // real integration TBD
  const [bmsReading] = useState<BMSReading | null>(null);
  const [cableTests, setCableTests] = useState<CableRunTest[]>([]);
  const [thermalSpots, setThermalSpots] = useState<ThermalSpot[]>([]);
  const [activeTab, setActiveTab] = useState<"bms" | "cables" | "thermal" | "notifications">("bms");

  // Initialize cable runs from props
  useEffect(() => {
    if (!cableRuns || cableRuns.length === 0) {
      setLoading(false);
      return;
    }
    const initialRuns: CableRunTest[] = cableRuns.map((r) => {
      const calc = calculateResistance(r.lengthM, r.sizeMm2);
      return {
        ...r,
        runId: r.id,
        calculatedOhms: calc,
        measuredOhms: null,
        status: "unmeasured",
        deviation: 0,
      };
    });
    setCableTests(initialRuns);
    setLoading(false);
  }, [cableRuns]);

  // Add cable measurement
  const handleAddMeasurement = useCallback((runId: string, ohms: number) => {
    setCableTests((prev) =>
      prev.map((r) => {
        if (r.runId !== runId) return r;
        const deviation = ((ohms - r.calculatedOhms) / r.calculatedOhms) * 100;
        const status = deviation > 20 ? "poor" : deviation > 10 ? "fair" : "good";
        return { ...r, measuredOhms: ohms, status, deviation };
      })
    );
    showToast("Measurement recorded", "success");
  }, [showToast]);

  // Calculate overall health score
  const health = useMemo<HardwareHealth>(() => {
    let score = 0;
    if (bmsConnected && bmsReading) score += 40;
    const testedCables = cableTests.filter((r) => r.measuredOhms !== null);
    const goodCables = testedCables.filter((r) => r.status === "good");
    score += testedCables.length > 0 ? (goodCables.length / testedCables.length) * 30 : 0;
    if (thermalSpots.length > 0) score += 15;
    else score += 15;
    if (bmsConnected) score += 15;
    return {
      bmsConnected,
      cableTested: testedCables.length,
      cableTotal: cableTests.length,
      thermalScanned: thermalSpots.length > 0,
      overallScore: Math.round(score),
    };
  }, [bmsConnected, bmsReading, cableTests, thermalSpots]);

  const tabBtn = (id: "bms" | "cables" | "thermal" | "notifications", label: string, icon: string, count?: number) => (
    <button
      key={id}
      onClick={() => setActiveTab(id)}
      className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
      style={{
        background: activeTab === id ? palette.learn : "transparent",
        color: activeTab === id ? "white" : "var(--color-ink-muted)",
        border: activeTab === id ? "none" : "1px solid #e0dbd0",
      }}
    >
      <i className={icon} />
      {label}
      {count !== undefined && count > 0 && (
        <span
          className="text-[9px] px-1.5 py-0.5 rounded-full font-bold"
          style={{ background: activeTab === id ? "rgba(255,255,255,0.2)" : `${palette.learn}15`, color: activeTab === id ? "white" : palette.learn }}
        >
          {count}
        </span>
      )}
    </button>
  );

  if (loading) {
    return (
      <div className="space-y-4">
        <SkeletonCard variant="stat" count={1} />
        <SkeletonCard variant="card" count={2} />
      </div>
    );
  }

  // Empty state for cable tab when no cable runs exist
  const cableRunsEmpty = (!cableRuns || cableRuns.length === 0) && activeTab === "cables";

  return (
    <div className="space-y-5">
      {/* Diagnostics Health Score */}
      <HealthScoreRing score={health.overallScore} />

      {/* Digital Twin Mini-Map */}
      <DigitalTwinMap systemId={systemId} nodeTypes={nodeTypes} />

      {/* Tab Navigation */}
      <div className="flex items-center gap-2 flex-wrap">
        {tabBtn("bms", "BMS", "ri-battery-2-charge-line")}
        {tabBtn("cables", "Cables", "ri-git-branch-line", cableTests.filter((r) => r.measuredOhms !== null).length)}
        {tabBtn("thermal", "Thermal", "ri-temp-hot-line", thermalSpots.length)}
        {tabBtn("notifications", "Alerts", "ri-notification-3-line")}
      </div>

      {/* Tab Content */}
      {activeTab === "bms" && (
        <BMSGaugeCluster
          reading={bmsReading}
          expectedVoltage={expectedVoltage}
        />
      )}

      {activeTab === "cables" && (
        cableRunsEmpty ? (
          <div className="rounded-2xl border p-6 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
            <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)" }}>
              <i className="ri-git-branch-line text-2xl" style={{ color: "var(--color-warning)" }} />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No cable runs yet</p>
            <p className="text-xs mb-5" style={{ color: "var(--color-ink-muted)" }}>Use the Cable Checker tool to create cable runs for this rig</p>
            <a href="/cable-checker" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-warning)" }}>
              <i className="ri-add-line" />Add Cable Runs
            </a>
          </div>
        ) : (
          <CableResistanceComparison runs={cableTests} onAddMeasurement={handleAddMeasurement} />
        )
      )}

      {activeTab === "thermal" && (
        <ThermalOverview spots={thermalSpots} />
      )}

      {activeTab === "notifications" && (
        <PushNotificationSetup />
      )}
    </div>
  );
}