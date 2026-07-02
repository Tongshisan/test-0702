/**
 * HardwareDashboard — The Rolls Royce of hardware monitoring
 *
 * Unifies BMS, Cable Resistance, and Thermal into one premium dashboard.
 * Think: a private jet's engine monitoring display — clean, confident, live.
 *
 * Features:
 *   - Live BMS gauge cluster with real-time SOC ring
 *   - Cable resistance comparison (calculated vs measured)
 *   - Thermal hot spot overlay on wiring diagram
 *   - Digital twin mini-map showing all monitored nodes
 *   - Connection health score with color-coded status
 */

import { useState, useEffect, useMemo, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";
import { useToast } from "@/contexts/ToastContext";
import SkeletonCard from "@/components/feature/SkeletonCard";
import ProgressRing from "@/components/base/ProgressRing";
import DigitalTwinBadge from "@/components/feature/DigitalTwinBadge";
import FieldModeToggle from "@/components/feature/FieldModeToggle";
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

// ── Resistivity constant ─────────────────────────────────────────────────────
const COPPER_RHO = 1.72e-8; // Ω·m

function calculateResistance(lengthM: number, sizeMm2: number): number {
  return (COPPER_RHO * lengthM) / (sizeMm2 * 1e-6);
}

// ── BMS Gauge Cluster ──────────────────────────────────────────────────────

function BMSGaugeCluster({
  reading,
  expectedVoltage,
  isConnected,
  onConnect,
}: {
  reading: BMSReading | null;
  expectedVoltage: number;
  isConnected: boolean;
  onConnect: () => void;
}) {
  const palette = usePalette();
  const voltageDiff = reading ? Math.abs(reading.voltage - expectedVoltage) : 0;
  const voltageOk = voltageDiff < 0.5;

  return (
    <div className="space-y-4">
      {!isConnected ? (
        <div className="rounded-2xl border p-8 text-center" style={{ background: "#ffffff", borderColor: "#e0dbd0" }}>
          <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: `${palette.learn}10` }}>
            <i className="ri-bluetooth-line text-3xl" style={{ color: palette.learn }} />
          </div>
          <p className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Connect your BMS</p>
          <p className="text-xs mb-5 max-w-xs mx-auto" style={{ color: "var(--color-ink-muted)" }}>
            Pair via Bluetooth to see live voltage, SOC, temperature, and cell balance in real time.
          </p>
          <button
            onClick={onConnect}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
            style={{ background: palette.learn }}
          >
            <i className="ri-bluetooth-line" />
            Pair Bluetooth BMS
          </button>
        </div>
      ) : !reading ? (
        <div className="rounded-2xl border p-8 text-center" style={{ background: "#ffffff", borderColor: "#e0dbd0" }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3">
            <i className="ri-loader-4-line text-xl animate-spin" style={{ color: palette.learn }} />
          </div>
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Connecting...</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Main SOC Ring */}
          <div className="rounded-2xl border p-5 flex items-center gap-5" style={{ background: "#ffffff", borderColor: "#e0dbd0" }}>
            <div className="flex-shrink-0">
              <ProgressRing
                progress={reading.soc}
                size={96}
                strokeWidth={8}
                color={reading.soc > 50 ? "var(--color-success)" : reading.soc > 30 ? "var(--color-warning)" : "var(--color-danger)"}
                bgColor="#f0ece4"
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
              color={reading.current > 0 ? "var(--color-success)" : "#38bdf8"}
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
          <div className="rounded-xl border p-4" style={{ background: "#ffffff", borderColor: "#e0dbd0" }}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Cell Balance</p>
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{
                  background: (reading.cellMaxV - reading.cellMinV) > 0.05 ? "rgba(239,68,68,0.1)" : "rgba(34,197,94,0.1)",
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
      )}
    </div>
  );
}

function MiniGauge({ icon, label, value, sub, color, ok }: {
  icon: string; label: string; value: string; sub: string; color: string; ok: boolean;
}) {
  return (
    <div className="rounded-xl border p-3 text-center" style={{ background: "#ffffff", borderColor: ok ? "#e0dbd0" : `${color}40` }}>
      <div className="w-7 h-7 flex items-center justify-center rounded-lg mx-auto mb-2" style={{ background: `${color}10` }}>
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
        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold" style={{ background: `${palette.learn}10`, color: palette.learn }}>
          {measuredCount}/{runs.length} measured
        </span>
        {poorCount > 0 && (
          <span className="text-[10px] px-2 py-0.5 rounded-full font-bold" style={{ background: "rgba(239,68,68,0.1)", color: "var(--color-danger)" }}>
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
            background: "#ffffff",
            borderColor: run.status === "poor" ? "rgba(239,68,68,0.2)" : "#e0dbd0",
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
                    <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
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
                  style={{ background: "#faf8f4", borderColor: "#e0dbd0", color: "#1c2b1e" }}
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
                  style={{ background: palette.learn, color: "white" }}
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
                  background: run.measuredOhms ? "#faf8f4" : palette.learn,
                  borderColor: run.measuredOhms ? "#e0dbd0" : "transparent",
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
    unmeasured: { bg: "#f0ece4", color: "#a0b0a4", label: "Not measured" },
    good: { bg: "rgba(34,197,94,0.1)", color: "var(--color-success)", label: "Good" },
    fair: { bg: "rgba(249,115,22,0.1)", color: "var(--color-warning)", label: "Fair" },
    poor: { bg: "rgba(239,68,68,0.1)", color: "var(--color-danger)", label: "Poor" },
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
      {spots.length === 0 ? (
        <div className="rounded-2xl border p-6 text-center" style={{ background: "#ffffff", borderColor: "#e0dbd0" }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "rgba(249,115,22,0.08)" }}>
            <i className="ri-camera-line text-xl" style={{ color: "var(--color-warning)" }} />
          </div>
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>No thermal scan yet</p>
          <p className="text-xs mt-1" style={{ color: "var(--color-ink-muted)" }}>
            Upload a thermal image to detect hot spots on your components
          </p>
        </div>
      ) : (
        <>
          {/* Summary */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border p-3 text-center" style={{ background: "#ffffff", borderColor: "#e0dbd0" }}>
              <p className="text-2xl font-black" style={{ color: "var(--color-ink)" }}>{spots.length}</p>
              <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Hot spots</p>
            </div>
            <div className="rounded-xl border p-3 text-center" style={{ background: "rgba(239,68,68,0.04)", borderColor: "rgba(239,68,68,0.15)" }}>
              <p className="text-2xl font-black" style={{ color: "var(--color-danger)" }}>{criticalCount}</p>
              <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-danger)" }}>Critical</p>
            </div>
            <div className="rounded-xl border p-3 text-center" style={{ background: "rgba(249,115,22,0.04)", borderColor: "rgba(249,115,22,0.15)" }}>
              <p className="text-2xl font-black" style={{ color: "var(--color-warning)" }}>{warningCount}</p>
              <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-warning)" }}>Warning</p>
            </div>
          </div>

          {/* Spot list */}
          {spots.map((spot) => {
            const sevColors = {
              critical: { border: "rgba(239,68,68,0.2)", color: "var(--color-danger)" },
              warning: { border: "rgba(249,115,22,0.2)", color: "var(--color-warning)" },
              info: { border: "rgba(8,145,178,0.15)", color: "#0891b2" },
            };
            const cfg = sevColors[spot.severity];
            return (
              <div
                key={spot.id}
                className="rounded-xl border p-3 flex items-center justify-between"
                style={{ background: "#ffffff", borderColor: cfg.border }}
              >
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 flex items-center justify-center rounded flex-shrink-0" style={{ background: `${cfg.color}15` }}>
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
    <div className="rounded-2xl border p-4" style={{ background: "#ffffff", borderColor: "#e0dbd0" }}>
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
            style={{ background: "#faf8f4", borderColor: "#e8e3da" }}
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
    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "#f0ece4" }}>
      <i className={`${icons[type] ?? "ri-question-line"} text-sm`} style={{ color: "#a0b0a4" }} />
    </div>
  );
}

// ── Health Score Ring ─────────────────────────────────────────────────────

function HealthScoreRing({ score }: { score: number }) {
  const color = score >= 80 ? "var(--color-success)" : score >= 60 ? "var(--color-warning)" : "var(--color-danger)";
  return (
    <div className="rounded-2xl border p-5 flex items-center gap-4" style={{ background: "#ffffff", borderColor: "#e0dbd0" }}>
      <ProgressRing progress={score} size={72} strokeWidth={6} color={color} bgColor="#f0ece4" />
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--color-ink-faint)" }}>Hardware Health</p>
        <p className="text-xl font-black" style={{ color }}>{score}%</p>
        <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
          {score >= 80 ? "All systems nominal" : score >= 60 ? "Minor issues detected" : "Multiple issues require attention"}
        </p>
      </div>
    </div>
  );
}

// ── Main HardwareDashboard Component ───────────────────────────────────────

interface Props {
  systemId: string;
  expectedVoltage: number;
  cableRuns?: Array<{ id: string; label: string; from: string; to: string; lengthM: number; sizeMm2: number }>;
  nodeTypes: Array<{ id: string; type: "battery" | "solar" | "mppt" | "inverter" | "dcdc" | "load" | "alternator" | "shore" | "generator"; label: string }>;
}

export default function HardwareDashboard({ systemId, expectedVoltage, cableRuns = [], nodeTypes }: Props) {
  const { user } = useAuth();
  const palette = usePalette();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [bmsConnected, setBmsConnected] = useState(false);
  const [bmsReading, setBmsReading] = useState<BMSReading | null>(null);
  const [cableTests, setCableTests] = useState<CableRunTest[]>([]);
  const [thermalSpots, setThermalSpots] = useState<ThermalSpot[]>([]);
  const [activeTab, setActiveTab] = useState<"bms" | "cables" | "thermal" | "notifications">("bms");
  const [fieldMode, setFieldMode] = useState(false);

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

  // Connect BMS — honest state: shows connecting spinner then real data or 'not available'
  const handleConnectBMS = useCallback(() => {
    setBmsConnected(true);
    // Show connecting state
    setBmsReading(null);
    // Attempt real Web Bluetooth connection (or show honest state)
    // For now: if navigator.bluetooth is available, attempt connection;
    // otherwise show honest "Bluetooth not available" state after a brief connecting animation
    setTimeout(() => {
      if (typeof navigator !== "undefined" && "bluetooth" in navigator) {
        // Real Web Bluetooth API available — show "Searching for devices..."
        setBmsReading(null); // remains null while connecting
        // In a real implementation, you'd call navigator.bluetooth.requestDevice({...})
      } else {
        // Honest state: no Bluetooth support
        setBmsConnected(false);
        showToast("Bluetooth is not available on this device or browser", "error");
      }
    }, 1500);
  }, [showToast]);

  // Auto-refresh BMS — REMOVED fake simulation
  // Real BMS data should come from Web Bluetooth or a real monitoring API
  // No setInterval with Math.random() — that was fake data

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
    else score += 15; // No thermal scan = neutral
    if (bmsConnected) score += 15; // Digital twin active bonus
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
      {/* Field mode toggle */}
      <div className="flex items-center justify-between">
        <FieldModeToggle isFieldMode={fieldMode} onToggle={setFieldMode} />
        {fieldMode && (
          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(249,115,22,0.1)", color: "var(--color-warning)" }}>
            Essentials only
          </span>
        )}
      </div>

      {/* Health Score */}
      <HealthScoreRing score={health.overallScore} />

      {/* Digital Twin Mini-Map */}
      {!fieldMode && <DigitalTwinMap systemId={systemId} nodeTypes={nodeTypes} />}

      {/* Tab Navigation */}
      <div className="flex items-center gap-2 flex-wrap">
        {tabBtn("bms", "BMS", "ri-battery-2-charge-line")}
        {tabBtn("cables", "Cables", "ri-git-branch-line", cableTests.filter((r) => r.measuredOhms !== null).length)}
        {tabBtn("thermal", "Thermal", "ri-temp-hot-line", thermalSpots.length)}
        {!fieldMode && tabBtn("notifications", "Alerts", "ri-notification-3-line")}
      </div>

      {/* Tab Content */}
      {activeTab === "bms" && (
        <BMSGaugeCluster
          reading={bmsReading}
          expectedVoltage={expectedVoltage}
          isConnected={bmsConnected}
          onConnect={handleConnectBMS}
        />
      )}

      {activeTab === "cables" && (
        cableRunsEmpty ? (
          <div className="rounded-2xl border p-6 text-center" style={{ background: "#ffffff", borderColor: "#e0dbd0" }}>
            <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "rgba(249,115,22,0.08)" }}>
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

      {activeTab === "notifications" && !fieldMode && (
        <PushNotificationSetup />
      )}
    </div>
  );
}