import { useState, useEffect, useCallback } from "react";
import { getActiveSystem, type OffGridSystem } from "@/lib/systemData";
import {
  loadCableRunsForSystem,
  saveCableRun,
  deleteCableRun,
  generateCableRunId,
  type CableRun,
  RUN_TYPE_CONFIG,
} from "@/lib/cableRunData";
import { useToast } from "@/contexts/ToastContext";

function autoGenerateRuns(system: OffGridSystem): CableRun[] {
  const ec = system.existingComponents;
  const runs: CableRun[] = [];
  const voltage = system.voltage as 12 | 24;

  // Battery to inverter
  if (ec.inverter) {
    const peakA = Math.ceil(ec.inverter.watts / voltage / 0.9);
    runs.push({
      id: generateCableRunId(),
      systemId: system.id,
      systemName: system.name || "My Rig",
      label: "Battery to Inverter",
      runType: "battery_to_inverter",
      customLabel: null,
      amps: peakA,
      roundTripMeters: 2.5,
      systemVoltage: voltage,
      isLithium: ec.battery?.chemistry === "LiFePO4" || true,
      cableMm2: peakA > 150 ? 50 : peakA > 120 ? 35 : peakA > 90 ? 25 : 16,
      cableLabel: peakA > 150 ? "50mm²" : peakA > 120 ? "35mm²" : peakA > 90 ? "25mm²" : "16mm²",
      fuseSize: Math.ceil(peakA * 1.25),
      fuseType: "ANL",
      voltDrop: 0,
      voltDropPct: 0,
      adequate: true,
      hasMismatchWarning: false,
      mismatchNote: null,
      savedAt: Date.now(),
      createdAt: new Date().toISOString(),
    });
  }

  // Panels to MPPT
  if (ec.panels && ec.mppt) {
    const stringA = ec.panels.isc * (ec.panels.qty > 3 ? 1 : ec.panels.qty);
    runs.push({
      id: generateCableRunId(),
      systemId: system.id,
      systemName: system.name || "My Rig",
      label: "Panels to MPPT",
      runType: "panels_to_mppt",
      customLabel: null,
      amps: Math.ceil(stringA),
      roundTripMeters: 6,
      systemVoltage: voltage,
      isLithium: ec.battery?.chemistry === "LiFePO4" || true,
      cableMm2: stringA > 30 ? 10 : stringA > 20 ? 6 : 4,
      cableLabel: stringA > 30 ? "10mm²" : stringA > 20 ? "6mm²" : "4mm²",
      fuseSize: Math.ceil(stringA * 1.25),
      fuseType: "Solar",
      voltDrop: 0,
      voltDropPct: 0,
      adequate: true,
      hasMismatchWarning: false,
      mismatchNote: null,
      savedAt: Date.now(),
      createdAt: new Date().toISOString(),
    });
  }

  // MPPT to battery
  if (ec.mppt) {
    runs.push({
      id: generateCableRunId(),
      systemId: system.id,
      systemName: system.name || "My Rig",
      label: "MPPT to Battery",
      runType: "mppt_to_battery",
      customLabel: null,
      amps: ec.mppt.maxChargeA,
      roundTripMeters: 2,
      systemVoltage: voltage,
      isLithium: ec.battery?.chemistry === "LiFePO4" || true,
      cableMm2: ec.mppt.maxChargeA > 40 ? 10 : 6,
      cableLabel: ec.mppt.maxChargeA > 40 ? "10mm²" : "6mm²",
      fuseSize: Math.ceil(ec.mppt.maxChargeA * 1.25),
      fuseType: "Breaker",
      voltDrop: 0,
      voltDropPct: 0,
      adequate: true,
      hasMismatchWarning: false,
      mismatchNote: null,
      savedAt: Date.now(),
      createdAt: new Date().toISOString(),
    });
  }

  // Battery to DC-DC
  if (ec.dcdc) {
    runs.push({
      id: generateCableRunId(),
      systemId: system.id,
      systemName: system.name || "My Rig",
      label: "Battery to DC-DC",
      runType: "battery_to_dcdc",
      customLabel: null,
      amps: ec.dcdc.outputA,
      roundTripMeters: 4,
      systemVoltage: voltage,
      isLithium: ec.battery?.chemistry === "LiFePO4" || true,
      cableMm2: ec.dcdc.outputA > 40 ? 10 : 6,
      cableLabel: ec.dcdc.outputA > 40 ? "10mm²" : "6mm²",
      fuseSize: Math.ceil(ec.dcdc.outputA * 1.25),
      fuseType: "Breaker",
      voltDrop: 0,
      voltDropPct: 0,
      adequate: true,
      hasMismatchWarning: false,
      mismatchNote: null,
      savedAt: Date.now(),
      createdAt: new Date().toISOString(),
    });
  }

  return runs;
}

export default function RigCableRuns() {
  const [system, setSystem] = useState<OffGridSystem | null>(null);
  const [runs, setRuns] = useState<CableRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingRun, setEditingRun] = useState<string | null>(null);
  const { showToast } = useToast();

  useEffect(() => {
    const sys = getActiveSystem();
    setSystem(sys);
    if (sys) {
      loadCableRunsForSystem(sys.id).then((saved) => {
        if (saved.length > 0) {
          setRuns(saved);
        } else {
          setRuns(autoGenerateRuns(sys));
        }
        setLoading(false);
      });
    } else {
      setLoading(false);
    }
  }, []);

  const updateRunField = useCallback((id: string, field: keyof CableRun, value: unknown) => {
    setRuns((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  }, []);

  const handleSave = useCallback(async (run: CableRun) => {
    try {
      await saveCableRun(run);
      showToast("Cable run saved", "success");
      setEditingRun(null);
    } catch {
      showToast("Couldn\'t save", "error");
    }
  }, [showToast]);

  const handleDelete = useCallback(async (id: string) => {
    try {
      await deleteCableRun(id);
      setRuns((prev) => prev.filter((r) => r.id !== id));
      showToast("Cable run deleted", "success");
    } catch {
      showToast("Couldn\'t delete", "error");
    }
  }, [showToast]);

  const handleAddRun = useCallback(() => {
    if (!system) return;
    const newRun: CableRun = {
      id: generateCableRunId(),
      systemId: system.id,
      systemName: system.name || "My Rig",
      label: "Custom Run",
      runType: "custom",
      customLabel: "New cable run",
      amps: 10,
      roundTripMeters: 1,
      systemVoltage: system.voltage as 12 | 24,
      isLithium: true,
      cableMm2: 4,
      cableLabel: "4mm²",
      fuseSize: 15,
      fuseType: "Breaker",
      voltDrop: 0,
      voltDropPct: 0,
      adequate: true,
      hasMismatchWarning: false,
      mismatchNote: null,
      savedAt: Date.now(),
      createdAt: new Date().toISOString(),
    };
    setRuns((prev) => [newRun, ...prev]);
    setEditingRun(newRun.id);
  }, [system]);

  if (loading) {
    return (
      <div className="rounded-2xl border p-8 text-center animate-pulse" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="w-14 h-14 rounded-2xl mx-auto mb-4" style={{ background: "var(--color-surface-muted)" }} />
        <div className="h-4 rounded-lg w-32 mx-auto mb-2" style={{ background: "var(--color-surface-muted)" }} />
        <div className="h-3 rounded-lg w-48 mx-auto" style={{ background: "var(--color-surface-muted)" }} />
      </div>
    );
  }

  if (!system) {
    return (
      <div className="rounded-2xl border p-8 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", borderStyle: "dashed" }}>
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "var(--color-surface-muted)" }}>
          <i className="ri-node-tree text-2xl" style={{ color: "var(--color-ink-faint)" }} />
        </div>
        <p className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>No rig selected</p>
        <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Create or select a rig to see auto-generated cable runs.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Cable Runs from Your Rig</h3>
          <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
            Auto-generated from your components. Edit lengths and currents to match your actual layout.
          </p>
          <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-information-line mr-0.5" />
            Cable sizing uses region-specific standards — AU/NZ: Tycab V90 per AS/NZS 3001.2 · US: Ancor Marine per ABYC E-11 · EU/UK: Nexans per IEC 60364 / BS 7671.
            In 12V systems, voltage drop governs before thermal ampacity on most runs.
          </p>
        </div>
        <button
          onClick={handleAddRun}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
          style={{ background: "var(--color-learn)", color: "white" }}
        >
          <i className="ri-add-line" />
          Add Run
        </button>
      </div>

      <div className="space-y-3">
        {runs.map((run) => {
          const config = RUN_TYPE_CONFIG[run.runType];
          const isEditing = editingRun === run.id;

          return (
            <div
              key={run.id}
              className="rounded-xl border p-4 transition-all"
              style={{
                background: "var(--color-card)",
                borderColor: run.hasMismatchWarning ? "color-mix(in srgb, var(--color-danger) 30%, transparent)" : "var(--color-surface-border)",
              }}
            >
              {isEditing ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="text-[10px] font-bold uppercase block mb-1" style={{ color: "var(--color-ink-faint)" }}>Name</label>
                      <input
                        type="text"
                        value={run.label}
                        onChange={(e) => updateRunField(run.id, "label", e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg border text-xs"
                        style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase block mb-1" style={{ color: "var(--color-ink-faint)" }}>Length (m)</label>
                      <input
                        type="number"
                        value={run.roundTripMeters}
                        onChange={(e) => updateRunField(run.id, "roundTripMeters", parseFloat(e.target.value) || 0)}
                        className="w-full px-2 py-1.5 rounded-lg border text-xs"
                        style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
                        step="0.1"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase block mb-1" style={{ color: "var(--color-ink-faint)" }}>Current (A)</label>
                      <input
                        type="number"
                        value={run.amps}
                        onChange={(e) => updateRunField(run.id, "amps", parseFloat(e.target.value) || 0)}
                        className="w-full px-2 py-1.5 rounded-lg border text-xs"
                        style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase block mb-1" style={{ color: "var(--color-ink-faint)" }}>Cable (mm²)</label>
                      <input
                        type="number"
                        value={run.cableMm2}
                        onChange={(e) => updateRunField(run.id, "cableMm2", parseFloat(e.target.value) || 0)}
                        className="w-full px-2 py-1.5 rounded-lg border text-xs"
                        style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSave(run)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                      style={{ background: "var(--color-learn)", color: "white" }}
                    >
                      Save
                    </button>
                    <button
                      onClick={() => setEditingRun(null)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                      style={{ color: "var(--color-ink-muted)" }}
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleDelete(run.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ml-auto"
                      style={{ color: "var(--color-danger)" }}
                    >
                      <i className="ri-delete-bin-line mr-1" />
                      Delete
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3">
                  <div
                    className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: `${config.color}12` }}
                  >
                    <i className={`${config.icon} text-xs`} style={{ color: config.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h4 className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{run.label}</h4>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: `${config.color}12`, color: config.color }}>
                        {config.label}
                      </span>
                      {run.hasMismatchWarning && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-danger) 10%, transparent)", color: "var(--color-danger)" }}>
                          <i className="ri-error-warning-line mr-0.5" />
                          Mismatch
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                      <span><i className="ri-ruler-line mr-0.5" />{run.roundTripMeters}m</span>
                      <span><i className="ri-flashlight-line mr-0.5" />{run.amps}A</span>
                      <span><i className="ri-battery-line mr-0.5" />{run.systemVoltage}V</span>
                      <span className="font-bold" style={{ color: config.color }}>{run.cableLabel}</span>
                      <span><i className="ri-shield-check-line mr-0.5" />{run.fuseSize}A {run.fuseType}</span>
                    </div>
                    {run.hasMismatchWarning && run.mismatchNote && (
                      <p className="text-[10px] mt-1.5" style={{ color: "#ef4444" }}>{run.mismatchNote}</p>
                    )}
                  </div>
                  <button
                    onClick={() => setEditingRun(run.id)}
                    className="text-[10px] font-semibold cursor-pointer px-2 py-1 rounded"
                    style={{ color: "var(--color-learn)", background: "var(--color-surface-muted)" }}
                  >
                    <i className="ri-edit-line mr-0.5" />
                    Edit
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {runs.length === 0 && (
        <div className="rounded-xl border p-6 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", borderStyle: "dashed" }}>
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            No cable runs yet. Add components to your rig to auto-generate cable runs.
          </p>
        </div>
      )}
    </div>
  );
}