import { useState, useCallback } from "react";

interface CableRun {
  id: string;
  name: string;
  length: number; // metres
  current: number; // amps
  voltage: number; // system voltage
  maxDropPercent: number;
}

const COPPER_RHO = 0.0172; // ohm*mm2/m at 75C

function calculateVoltageDrop(run: CableRun, areaMm2: number): number {
  // Vdrop = (2 * L * I * rho) / A
  const dropV = (2 * run.length * run.current * COPPER_RHO) / areaMm2;
  return dropV;
}

function getRecommendedCable(run: CableRun): {
  recommendedMm2: number;
  dropV: number;
  dropPercent: number;
  status: "ok" | "marginal" | "fail";
  nextSizeUp: number;
} {
  const standardSizes = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95];
  for (const size of standardSizes) {
    const dropV = calculateVoltageDrop(run, size);
    const dropPercent = (dropV / run.voltage) * 100;
    if (dropPercent <= run.maxDropPercent) {
      const nextSizeUp = standardSizes[standardSizes.indexOf(size) + 1] ?? size;
      return {
        recommendedMm2: size,
        dropV,
        dropPercent,
        status: dropPercent <= run.maxDropPercent * 0.6 ? "ok" : "marginal",
        nextSizeUp,
      };
    }
  }
  // No standard size works
  const dropV = calculateVoltageDrop(run, 95);
  const dropPercent = (dropV / run.voltage) * 100;
  return {
    recommendedMm2: 95,
    dropV,
    dropPercent,
    status: "fail",
    nextSizeUp: 95,
  };
}

export default function CableRunCalculator() {
  const [runs, setRuns] = useState<CableRun[]>([
    { id: "1", name: "Battery to Inverter", length: 2.5, current: 167, voltage: 12, maxDropPercent: 3 },
    { id: "2", name: "Battery to DC-DC", length: 4, current: 40, voltage: 12, maxDropPercent: 3 },
    { id: "3", name: "Solar panels to MPPT", length: 8, current: 15, voltage: 36, maxDropPercent: 2 },
  ]);
  const [editingRun, setEditingRun] = useState<string | null>(null);

  const addRun = useCallback(() => {
    const id = String(runs.length + 1);
    setRuns((prev) => [...prev, { id, name: "New cable run", length: 1, current: 10, voltage: 12, maxDropPercent: 3 }]);
    setEditingRun(id);
  }, [runs.length]);

  const updateRun = useCallback((id: string, updates: Partial<CableRun>) => {
    setRuns((prev) => prev.map((r) => (r.id === id ? { ...r, ...updates } : r)));
  }, []);

  const removeRun = useCallback((id: string) => {
    setRuns((prev) => prev.filter((r) => r.id !== id));
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold" style={{ color: "var(--color-ink-muted)" }}>
          <i className="ri-information-line mr-1" />
          Vdrop = (2 &times; L &times; I &times; &rho;) &divide; A
        </p>
        <button
          onClick={addRun}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
          style={{ background: "var(--color-learn)", color: "white" }}
        >
          <i className="ri-add-line" />
          Add Run
        </button>
      </div>

      <div className="space-y-3">
        {runs.map((run) => {
          const result = getRecommendedCable(run);
          const isEditing = editingRun === run.id;

          return (
            <div
              key={run.id}
              className="rounded-xl border p-4 transition-all"
              style={{
                background: "var(--color-card)",
                borderColor: result.status === "ok" ? "color-mix(in srgb, var(--color-success) 30%, transparent)" : result.status === "marginal" ? "color-mix(in srgb, var(--color-warning) 30%, transparent)" : "color-mix(in srgb, var(--color-danger) 30%, transparent)",
              }}
            >
              {isEditing ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="text-[10px] font-bold uppercase block mb-1" style={{ color: "var(--color-ink-faint)" }}>Name</label>
                    <input
                      type="text"
                      value={run.name}
                      onChange={(e) => updateRun(run.id, { name: e.target.value })}
                      className="w-full px-2 py-1.5 rounded-lg border text-xs"
                      style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase block mb-1" style={{ color: "var(--color-ink-faint)" }}>Length (m)</label>
                    <input
                      type="number"
                      value={run.length}
                      onChange={(e) => updateRun(run.id, { length: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2 py-1.5 rounded-lg border text-xs"
                      style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
                      step="0.1"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase block mb-1" style={{ color: "var(--color-ink-faint)" }}>Current (A)</label>
                    <input
                      type="number"
                      value={run.current}
                      onChange={(e) => updateRun(run.id, { current: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2 py-1.5 rounded-lg border text-xs"
                      style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase block mb-1" style={{ color: "var(--color-ink-faint)" }}>Voltage (V)</label>
                    <input
                      type="number"
                      value={run.voltage}
                      onChange={(e) => updateRun(run.id, { voltage: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2 py-1.5 rounded-lg border text-xs"
                      style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-4 flex items-center gap-3 mt-1">
                    <button
                      onClick={() => setEditingRun(null)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                      style={{ background: "var(--color-learn)", color: "white" }}
                    >
                      Done
                    </button>
                    <button
                      onClick={() => removeRun(run.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                      style={{ color: "#ef4444" }}
                    >
                      <i className="ri-delete-bin-line mr-1" />
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{run.name}</h4>
                      <button
                        onClick={() => setEditingRun(run.id)}
                        className="text-[10px] font-semibold cursor-pointer px-2 py-0.5 rounded"
                        style={{ color: "var(--color-learn)", background: "var(--color-surface-muted)" }}
                      >
                        <i className="ri-edit-line mr-0.5" />
                        Edit
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                      <span><i className="ri-ruler-line mr-0.5" />{run.length}m</span>
                      <span><i className="ri-flashlight-line mr-0.5" />{run.current}A</span>
                      <span><i className="ri-battery-line mr-0.5" />{run.voltage}V</span>
                      <span><i className="ri-percent-line mr-0.5" />Max {run.maxDropPercent}% drop</span>
                    </div>
                    <div className="flex items-center gap-3 mt-2">
                      <span
                        className="text-sm font-black"
                        style={{ color: result.status === "ok" ? "var(--color-success)" : result.status === "marginal" ? "var(--color-warning)" : "var(--color-danger)" }}
                      >
                        {result.recommendedMm2}mm&sup2;
                      </span>
                      <span className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                        Drop: {result.dropV.toFixed(2)}V ({result.dropPercent.toFixed(2)}%)
                      </span>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{
                          background: result.status === "ok" ? "color-mix(in srgb, var(--color-success) 10%, transparent)" : result.status === "marginal" ? "color-mix(in srgb, var(--color-warning) 10%, transparent)" : "color-mix(in srgb, var(--color-danger) 10%, transparent)",
                          color: result.status === "ok" ? "var(--color-success)" : result.status === "marginal" ? "var(--color-warning)" : "var(--color-danger)",
                        }}
                      >
                        {result.status === "ok" ? "Good" : result.status === "marginal" ? "Marginal — consider " + result.nextSizeUp + "mm2" : "FAIL — upsize cable"}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}