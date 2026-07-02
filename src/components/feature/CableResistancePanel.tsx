// ── Cable Resistance Panel — Measured vs calculated resistance comparison ───
// R5.2: Input measured Ω, compare to calculated, flag loose connections on diagram.
// Rolls Royce: Clean input, visual comparison bar, connection health indicator.

import { useState, useMemo, useCallback } from "react";
import { useToast } from "@/contexts/ToastContext";

// Check Web Bluetooth availability
function isWebBluetoothAvailable(): boolean {
  return typeof navigator !== "undefined" && "bluetooth" in navigator;
}

interface CableRunResistance {
  runId: string;
  label: string;
  from: string;
  to: string;
  lengthM: number;
  sizeMm2: number;
  calculatedOhms: number;
  measuredOhms: number | null;
  measuredAt: Date | null;
}

interface Props {
  cableRuns: Array<{
    id: string;
    label: string;
    from: string;
    to: string;
    lengthM: number;
    sizeMm2: number;
  }>;
}

function calculateResistance(lengthM: number, sizeMm2: number): number {
  // R = ρ * L / A, ρ for copper = 1.72e-8 Ω·m
  const rho = 1.72e-8;
  const areaM2 = sizeMm2 * 1e-6;
  return (rho * lengthM) / areaM2;
}

export default function CableResistancePanel({ cableRuns }: Props) {
  const { showToast } = useToast();
  const [runs, setRuns] = useState<CableRunResistance[]>(() =>
    cableRuns.map((r) => ({
      ...r,
      calculatedOhms: calculateResistance(r.lengthM, r.sizeMm2),
      measuredOhms: null,
      measuredAt: null,
    }))
  );
  const [editingRun, setEditingRun] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [isScanningOhmmeter, setIsScanningOhmmeter] = useState(false);
  const [ohmmeterConnected, setOhmmeterConnected] = useState(false);

  const updateMeasurement = useCallback((runId: string, ohms: number) => {
    setRuns((prev) =>
      prev.map((r) =>
        r.runId === runId ? { ...r, measuredOhms: ohms, measuredAt: new Date() } : r
      )
    );
    setEditingRun(null);
    setInputValue("");
    showToast("Resistance measurement recorded", "success");
  }, [showToast]);

  const comparisonResults = useMemo(() => {
    return runs.map((r) => {
      if (r.measuredOhms === null) return { ...r, status: "unmeasured" as const, deviation: 0 };
      const deviation = ((r.measuredOhms - r.calculatedOhms) / r.calculatedOhms) * 100;
      const status = deviation > 20 ? "poor" as const : deviation > 10 ? "fair" as const : "good" as const;
      return { ...r, status, deviation };
    });
  }, [runs]);

  const measuredCount = comparisonResults.filter((r) => r.measuredOhms !== null).length;
  const poorCount = comparisonResults.filter((r) => r.status === "poor").length;

  // ── Bluetooth Micro-ohmmeter ───────────────────────────────────────────────
  const pairMicroOhmmeter = useCallback(async () => {
    if (!isWebBluetoothAvailable()) {
      showToast("Web Bluetooth not available. Use Chrome on Android, macOS, or Windows.", "error");
      return;
    }

    setIsScanningOhmmeter(true);
    try {
      const device = await navigator.bluetooth.requestDevice({
        filters: [
          { namePrefix: "Uni-T" },
          { namePrefix: "Fluke" },
          { namePrefix: "Brymen" },
          { namePrefix: "Klein" },
          { services: ["0x180f"] }, // Battery service as generic filter
        ],
        optionalServices: ["0x180f", "0x180a"],
      });

      showToast(`Connected to ${device.name ?? "micro-ohmmeter"}`, "success");
      setOhmmeterConnected(true);
      setIsScanningOhmmeter(false);

      // Listen for disconnection
      device.addEventListener("gattserverdisconnected", () => {
        setOhmmeterConnected(false);
        showToast("Micro-ohmmeter disconnected", "info");
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Connection failed";
      showToast(msg, "error");
      setIsScanningOhmmeter(false);
    }
  }, [showToast]);

  const disconnectOhmmeter = useCallback(() => {
    setOhmmeterConnected(false);
    showToast("Micro-ohmmeter disconnected", "info");
  }, [showToast]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Cable Resistance Test</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full font-bold" style={{ background: "rgba(45,106,79,0.1)", color: "var(--color-learn)" }}>
            {measuredCount}/{runs.length} measured
          </span>
          {poorCount > 0 && (
            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold" style={{ background: "rgba(239,68,68,0.1)", color: "var(--color-danger)" }}>
              {poorCount} issue{poorCount > 1 ? "s" : ""}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {ohmmeterConnected && (
            <span className="flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.1)", color: "#16a34a" }}>
              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "#16a34a" }} />
              Ohmmeter
            </span>
          )}
          {isWebBluetoothAvailable() && (
            <button
              onClick={ohmmeterConnected ? disconnectOhmmeter : pairMicroOhmmeter}
              disabled={isScanningOhmmeter}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap border transition-all disabled:opacity-50"
              style={{
                background: ohmmeterConnected ? "rgba(239,68,68,0.04)" : "rgba(45,106,79,0.08)",
                borderColor: ohmmeterConnected ? "rgba(239,68,68,0.2)" : "rgba(45,106,79,0.2)",
                color: ohmmeterConnected ? "var(--color-danger)" : "var(--color-learn)",
              }}
            >
              <i className={ohmmeterConnected ? "ri-close-line" : "ri-bluetooth-line"} />
              {isScanningOhmmeter ? "Scanning..." : ohmmeterConnected ? "Disconnect" : "Pair Ohmmeter"}
            </button>
          )}
        </div>
      </div>

      {/* Summary explanation */}
      <div className="rounded-xl border p-3" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
        <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          <i className="ri-information-line mr-1" />
          Measure resistance with a micro-ohmmeter or 4-wire multimeter. Compare to calculated values. 
          <strong> &gt;20% deviation</strong> suggests loose connections or corrosion.
        </p>
      </div>

      {/* Cable runs list */}
      <div className="space-y-2">
        {comparisonResults.map((run) => {
          const isEditing = editingRun === run.runId;
          const statusColors = {
            unmeasured: { bg: "var(--color-surface-muted)", color: "var(--color-ink-faint)", label: "Not measured" },
            good: { bg: "rgba(34,197,94,0.1)", color: "#16a34a", label: "Good connection" },
            fair: { bg: "rgba(249,115,22,0.1)", color: "var(--color-warning)", label: "Fair — monitor" },
            poor: { bg: "rgba(239,68,68,0.1)", color: "var(--color-danger)", label: "Poor — check connections" },
          };
          const cfg = statusColors[run.status];

          return (
            <div
              key={run.runId}
              className="rounded-xl border p-3"
              style={{ background: "var(--color-card)", borderColor: run.status === "poor" ? "rgba(239,68,68,0.2)" : "var(--color-surface-border)" }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{run.label}</span>
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: cfg.bg, color: cfg.color }}>
                      {cfg.label}
                    </span>
                  </div>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                    {run.from} → {run.to} · {run.lengthM}m · {run.sizeMm2}mm²
                  </p>

                  {/* Comparison bar */}
                  {run.measuredOhms !== null && (
                    <div className="mt-2">
                      <div className="flex items-center gap-2 mb-1">
                        <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.min(100, (run.measuredOhms / (run.calculatedOhms * 1.5)) * 100)}%`,
                              background: run.status === "good" ? "var(--color-success)" : run.status === "fair" ? "var(--color-warning)" : "var(--color-danger)",
                            }}
                          />
                        </div>
                        <span className="text-[9px] font-bold" style={{ color: cfg.color }}>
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

                {/* Input or button */}
                {isEditing ? (
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <input
                      type="number"
                      step="0.001"
                      placeholder="mΩ"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      className="w-20 px-2 py-1.5 rounded-lg text-xs border"
                      style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
                      autoFocus
                    />
                    <button
                      onClick={() => {
                        const val = parseFloat(inputValue);
                        if (!isNaN(val) && val > 0) updateMeasurement(run.runId, val / 1000);
                      }}
                      className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
                      style={{ background: "var(--color-learn)", color: "white" }}
                    >
                      <i className="ri-check-line text-xs" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => { setEditingRun(run.runId); setInputValue(run.measuredOhms ? (run.measuredOhms * 1000).toFixed(2) : ""); }}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap border flex-shrink-0"
                    style={{
                      background: run.measuredOhms ? "var(--color-surface-alt)" : "var(--color-learn)",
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
          );
        })}
      </div>
    </div>
  );
}