import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";
import {
  loadAllSystemsAsync,
  getDisplayName,
  type OffGridSystem,
  SYSTEM_TYPE_META,
} from "@/lib/systemData";
import GuestPrompt from "@/components/feature/GuestPrompt";
import {
  saveCableRun,
  generateCableRunId,
  detectMismatch,
  RUN_TYPE_CONFIG,
  type CableRun,
  type CableRunComponent,
  type ComponentCurrentLimits,
} from "@/lib/cableRunData";
import { markCableCheckerComplete } from "@/lib/completionStatus";

// ── Auto-journal helper ───────────────────────────────────────────────────────
async function autoJournalCableRun(
  userId: string,
  systemId: string,
  systemName: string,
  run: CableRun
): Promise<void> {
  const runLabel = run.runType === "custom" && run.customLabel
    ? run.customLabel
    : RUN_TYPE_CONFIG[run.runType]?.label ?? run.label;

  const body = [
    `Cable: ${run.cableLabel}`,
    `Fuse: ${run.fuseSize}A ${run.fuseType}`,
    `Voltage drop: ${run.voltDrop.toFixed(2)}V (${run.voltDropPct.toFixed(1)}%)`,
    `Run: ${run.amps}A over ${run.roundTripMeters.toFixed(1)}m @ ${run.systemVoltage}V`,
    run.hasMismatchWarning ? `⚠ Saved with mismatch warning: ${run.mismatchNote}` : null,
  ].filter(Boolean).join("\n");

  await supabase.from("build_journal_entries").insert({
    user_id: userId,
    system_id: systemId,
    system_name: systemName,
    title: `Cable run saved: ${runLabel}`,
    body,
    entry_type: "install",
    photo_urls: [],
    component_tag: "Wiring",
    cost_aud: null,
    entry_date: new Date().toISOString().split("T")[0],
  });
}

// ── Run type options — generated from build components ────────────────────────
function buildRunOptions(system: OffGridSystem): { value: CableRunComponent; label: string; icon: string; color: string; available: boolean; reason?: string }[] {
  const ec = system.existingComponents;
  const hasInverter = !!ec.inverter;
  const hasMppt = !!ec.mppt;
  const hasDcdc = !!ec.dcdc;
  const hasBattery = !!ec.battery;
  const hasPanels = !!ec.panels;

  return [
    {
      value: "battery_to_inverter",
      ...RUN_TYPE_CONFIG.battery_to_inverter,
      available: hasBattery && hasInverter,
      reason: !hasBattery ? "Add a battery to your rig" : !hasInverter ? "Add an inverter to your rig" : undefined,
    },
    {
      value: "mppt_to_battery",
      ...RUN_TYPE_CONFIG.mppt_to_battery,
      available: hasMppt && hasBattery,
      reason: !hasMppt ? "Add an MPPT to your rig" : !hasBattery ? "Add a battery to your rig" : undefined,
    },
    {
      value: "panels_to_mppt",
      ...RUN_TYPE_CONFIG.panels_to_mppt,
      available: hasPanels && hasMppt,
      reason: !hasPanels ? "Add panels to your rig" : !hasMppt ? "Add an MPPT to your rig" : undefined,
    },
    {
      value: "battery_to_dcfuse",
      ...RUN_TYPE_CONFIG.battery_to_dcfuse,
      available: hasBattery,
      reason: !hasBattery ? "Add a battery to your rig" : undefined,
    },
    {
      value: "battery_to_dcdc",
      ...RUN_TYPE_CONFIG.battery_to_dcdc,
      available: hasBattery && hasDcdc,
      reason: !hasBattery ? "Add a battery to your rig" : !hasDcdc ? "Add a DC-DC charger to your rig" : undefined,
    },
    {
      value: "shore_to_charger",
      ...RUN_TYPE_CONFIG.shore_to_charger,
      available: true,
    },
    {
      value: "dcfuse_to_load",
      ...RUN_TYPE_CONFIG.dcfuse_to_load,
      available: true,
    },
    {
      value: "custom",
      ...RUN_TYPE_CONFIG.custom,
      available: true,
    },
    {
      value: "unassigned",
      ...RUN_TYPE_CONFIG.unassigned,
      available: true,
    },
  ];
}

// ── Component current limits from build ───────────────────────────────────────
function getComponentLimits(system: OffGridSystem): ComponentCurrentLimits {
  const ec = system.existingComponents;
  const inverterMaxA = ec.inverter
    ? Math.round((ec.inverter.watts / system.voltage) / 0.9)
    : null;
  const mpptMaxA = ec.mppt ? ec.mppt.maxChargeA : null;
  const dcdcMaxA = ec.dcdc ? ec.dcdc.outputA : null;
  const batteryMaxA = null; // not tracked in existing components
  return { inverterMaxA, mpptMaxA, dcdcMaxA, batteryMaxA };
}

// ── Props ─────────────────────────────────────────────────────────────────────
interface SaveCableRunModalProps {
  open: boolean;
  onClose: () => void;
  // Calc result to save
  calcAmps: number;
  roundTripMeters: number;
  systemVoltage: 12 | 24;
  isLithium: boolean;
  cableMm2: number;
  cableLabel: string;
  fuseSize: number;
  fuseType: string;
  voltDrop: number;
  voltDropPct: number;
  adequate: boolean;
}

export default function SaveCableRunModal({
  open,
  onClose,
  calcAmps,
  roundTripMeters,
  systemVoltage,
  isLithium,
  cableMm2,
  cableLabel,
  fuseSize,
  fuseType,
  voltDrop,
  voltDropPct,
  adequate,
}: SaveCableRunModalProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [systems, setSystems] = useState<OffGridSystem[]>([]);
  const [selectedSystemId, setSelectedSystemId] = useState<string | null>(null);
  const [selectedRunType, setSelectedRunType] = useState<CableRunComponent>("unassigned");
  const [customLabel, setCustomLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingAnyway, setSavingAnyway] = useState(false);
  const [loadingBuilds, setLoadingBuilds] = useState(false);
  const [step, setStep] = useState<"build" | "run" | "mismatch" | "no-build">("build");
  const [mismatchNote, setMismatchNote] = useState<string | null>(null);
  const [creatingBuild, setCreatingBuild] = useState(false);
  const [newBuildName, setNewBuildName] = useState("");
  const [newBuildVoltage, setNewBuildVoltage] = useState<12 | 24>(systemVoltage);

  useEffect(() => {
    if (!open || !user) return;
    setLoadingBuilds(true);
    loadAllSystemsAsync().then((all) => {
      setSystems(all);
      if (all.length === 0) {
        setStep("no-build");
      } else if (all.length === 1) {
        setSelectedSystemId(all[0].id);
        setStep("run");
      } else {
        // Pre-select the active system so the user skips the build picker
        const activeId = localStorage.getItem("offgrid_active_system_id");
        const activeMatch = activeId ? all.find((s) => s.id === activeId) : null;
        if (activeMatch) {
          setSelectedSystemId(activeMatch.id);
          setStep("run");
        } else {
          setStep("build");
        }
      }
      setLoadingBuilds(false);
    });
  }, [open, user]);

  // Reset on close
  useEffect(() => {
    if (!open) {
      setStep("build");
      setSelectedRunType("unassigned");
      setCustomLabel("");
      setMismatchNote(null);
      setSavingAnyway(false);
    }
  }, [open]);

  if (!open) return null;

  // ── Unauth gate ───────────────────────────────────────────────────────────
  if (!user) {
    return (
      <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="w-full max-w-sm">
          <GuestPrompt
            action="save cable runs to your rig"
            benefit="Create a free account to save this cable run to your rig and track your full wiring schedule."
            context="modal"
            icon="ri-save-line"
            color="#f97316"
            onDismiss={onClose}
          />
        </div>
      </div>
    );
  }

  const selectedSystem = systems.find((s) => s.id === selectedSystemId) ?? null;
  const runOptions = selectedSystem ? buildRunOptions(selectedSystem) : [];
  const limits = selectedSystem ? getComponentLimits(selectedSystem) : null;

  const handleSelectBuild = (id: string) => {
    setSelectedSystemId(id);
    setStep("run");
  };

  const handleSelectRunType = (type: CableRunComponent) => {
    setSelectedRunType(type);
    // Check mismatch immediately
    if (limits && type !== "unassigned" && type !== "custom") {
      const warning = detectMismatch(type, calcAmps, limits);
      setMismatchNote(warning);
    } else {
      setMismatchNote(null);
    }
  };

  const handleSave = async (forceAnyway = false) => {
    if (!selectedSystem || !user) return;

    // Check mismatch before saving (unless forced)
    if (!forceAnyway && mismatchNote) {
      setStep("mismatch");
      return;
    }

    setSaving(true);
    try {
      const runLabel = selectedRunType === "custom" && customLabel.trim()
        ? customLabel.trim()
        : selectedRunType === "unassigned"
        ? `Unassigned run — ${calcAmps}A`
        : RUN_TYPE_CONFIG[selectedRunType]?.label ?? "Cable Run";

      const run: CableRun = {
        id: generateCableRunId(),
        systemId: selectedSystem.id,
        systemName: selectedSystem.name,
        label: runLabel,
        runType: selectedRunType,
        customLabel: selectedRunType === "custom" ? (customLabel.trim() || null) : null,
        amps: calcAmps,
        roundTripMeters,
        systemVoltage,
        isLithium,
        cableMm2,
        cableLabel,
        fuseSize,
        fuseType,
        voltDrop,
        voltDropPct,
        adequate,
        hasMismatchWarning: forceAnyway && !!mismatchNote,
        mismatchNote: forceAnyway ? mismatchNote : null,
        savedAt: Date.now(),
        createdAt: new Date().toISOString(),
      };

      await saveCableRun(run);

      // Auto-journal entry
      try {
        await autoJournalCableRun(user.id, selectedSystem.id, selectedSystem.name, run);
      } catch {
        // Journal is best-effort — don't fail the save if it errors
      }

      // Write completion_status back to the system so P2 tips disappear
      try {
        await markCableCheckerComplete(selectedSystem.id);
      } catch {
        // best-effort — don't fail the save
      }

      showToast(
        "Cable run saved!",
        "success",
        `${runLabel} added to ${selectedSystem.name}. Auto-logged to your Build Journal.`
      );
      onClose();
    } catch {
      showToast("Save failed", "error", "Couldn't save the cable run — check your connection and try again.");
    } finally {
      setSaving(false);
      setSavingAnyway(false);
    }
  };

  // ── Quick build creation ──────────────────────────────────────────────────
  const handleCreateBuild = async () => {
    if (!newBuildName.trim() || !user) return;
    setCreatingBuild(true);
    try {
      const { generateId, EMPTY_COMPONENTS, SYSTEM_TYPE_META: META } = await import("@/lib/systemData");
      const now = new Date().toISOString();
      const system = {
        id: generateId("sys"),
        name: newBuildName.trim(),
        type: "van" as const,
        color: META.van.color,
        voltage: newBuildVoltage,
        powerMode: "ac-dc" as const,
        vehicleMake: null,
        vehicleModel: null,
        vehicleYear: null,
        alternator: null,
        existingComponents: EMPTY_COMPONENTS,
        locationProfileIds: [],
        activeLocationProfileId: null,
        createdAt: now,
        updatedAt: now,
      };
      const { upsertSystemAsync } = await import("@/lib/systemData");
      await upsertSystemAsync(system);
      setSystems([system]);
      setSelectedSystemId(system.id);
      setStep("run");
    } catch {
      showToast("Couldn't create build", "error", "Try again.");
    } finally {
      setCreatingBuild(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-surface-subtle border border-surface-border rounded-2xl w-full max-w-md overflow-hidden max-h-[90vh] flex flex-col">

        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b border-surface-border flex items-center justify-between flex-shrink-0">
          <div>
            <h2 className="text-base font-bold text-ink">Save to Rig</h2>
            <p className="text-[10px] text-ink-muted mt-0.5">
              {step === "build" ? "Choose which rig to save this run to" :
               step === "run" ? "What is this cable run for?" :
               step === "mismatch" ? "Mismatch detected" :
               "Create a build first"}
            </p>
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted transition-all cursor-pointer flex-shrink-0">
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* Calc summary strip */}
        <div className="px-5 py-3 bg-[#f97316]/6 border-b border-[#f97316]/15 flex items-center gap-3 flex-shrink-0">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[#f97316]/15 flex-shrink-0">
            <i className="ri-git-branch-line text-[#f97316] text-sm" />
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs font-bold text-ink">{cableLabel}</span>
            <span className="text-[10px] text-ink-muted">{fuseSize}A {fuseType}</span>
            <span className={`text-[10px] font-bold ${voltDropPct <= 2 ? "text-[var(--color-success)]" : voltDropPct <= 3 ? "text-[var(--color-warning)]" : "text-[var(--color-danger)]"}`}>
              {voltDropPct.toFixed(1)}% drop
            </span>
            <span className="text-[10px] text-[var(--color-ink-muted)]">{calcAmps}A · {roundTripMeters.toFixed(1)}m · {systemVoltage}V</span>
          </div>
        </div>

        <div className="overflow-y-auto flex-1 px-5 py-4">

          {/* ── Step: No build ── */}
          {step === "no-build" && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col items-center text-center py-4">
                <div className="w-12 h-12 flex items-center justify-center rounded-2xl bg-[#f97316]/10 border border-[#f97316]/20 mb-3">
                  <i className="ri-stack-line text-[#f97316] text-xl" />
                </div>
                <p className="text-sm font-bold text-ink mb-1">No rigs yet</p>
                <p className="text-xs text-ink-muted leading-relaxed max-w-xs">Create a rig in 30 seconds. This cable run will be saved to it as an unassigned run.</p>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-ink-muted uppercase tracking-widest mb-1.5">Rig Name</label>
                <input
                  type="text"
                  placeholder="e.g. My Van"
                  value={newBuildName}
                  onChange={(e) => setNewBuildName(e.target.value)}
                  className="w-full bg-[var(--color-card)] border border-surface-border rounded-xl px-3 py-2.5 text-sm text-ink placeholder-ink-faint focus:outline-none focus:border-[#f97316]/40"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-ink-muted uppercase tracking-widest mb-1.5">System Voltage</label>
                <div className="flex gap-2">
                  {([12, 24, 48] as const).map((v) => (
                    <button
                      key={v}
                      onClick={() => setNewBuildVoltage(v)}
                      className={`flex-1 py-2 rounded-xl border text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                        newBuildVoltage === v
                          ? "bg-[#f97316]/20 border-[#f97316]/50 text-[#f97316]"
                          : "bg-surface-muted border-surface-border text-ink-muted hover:text-ink"
                      }`}
                    >
                      {v}V
                    </button>
                  ))}
                </div>
              </div>
              <button
                onClick={handleCreateBuild}
                disabled={!newBuildName.trim() || creatingBuild}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white bg-[#f97316] hover:bg-[#ea6c0a] transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {creatingBuild ? <i className="ri-loader-4-line animate-spin" /> : <i className="ri-add-line" />}
                {creatingBuild ? "Creating..." : "Create Rig & Save Run"}
              </button>
            </div>
          )}

          {/* ── Step: Build picker ── */}
          {step === "build" && (
            <div className="flex flex-col gap-2">
              {loadingBuilds ? (
                <div className="flex items-center justify-center py-8">
                  <i className="ri-loader-4-line text-ink-faint text-xl animate-spin" />
                </div>
              ) : (
                systems.map((sys) => {
                  const meta = SYSTEM_TYPE_META[sys.type];
                  return (
                    <button
                      key={sys.id}
                      onClick={() => handleSelectBuild(sys.id)}
                      className="flex items-center gap-3 px-4 py-3.5 rounded-xl border transition-all cursor-pointer text-left"
                      style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; (e.currentTarget as HTMLElement).style.borderColor = "#c8c0b4"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "#f8f6f1"; (e.currentTarget as HTMLElement).style.borderColor = "#d6cfc4"; }}
                    >
                      <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ backgroundColor: `${meta.color}18` }}>
                        <i className={`${meta.icon} text-base`} style={{ color: meta.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">{getDisplayName(sys)}</p>
                        <p className="text-[10px] text-ink-muted">{meta.label} · {sys.voltage}V</p>
                      </div>
                      <i className="ri-arrow-right-line text-ink-faint text-sm flex-shrink-0" />
                    </button>
                  );
                })
              )}
            </div>
          )}

          {/* ── Step: Run type picker ── */}
          {step === "run" && selectedSystem && (
            <div className="flex flex-col gap-3">
              {/* Selected build badge */}
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl border" style={{ background: "#f8f6f1", borderColor: "#e0dbd0" }}>
                <div className="w-5 h-5 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${SYSTEM_TYPE_META[selectedSystem.type].color}18` }}>
                  <i className={`${SYSTEM_TYPE_META[selectedSystem.type].icon} text-[10px]`} style={{ color: SYSTEM_TYPE_META[selectedSystem.type].color }} />
                </div>
                <span className="text-xs font-semibold text-ink-muted flex-1 truncate">{getDisplayName(selectedSystem)}</span>
                {systems.length > 1 && (
                  <button onClick={() => setStep("build")} className="text-[10px] text-[#f97316] font-bold cursor-pointer whitespace-nowrap hover:opacity-80">Change</button>
                )}
              </div>

              <p className="text-[10px] font-bold text-ink-faint uppercase tracking-widest">What is this cable run for?</p>

              <div className="flex flex-col gap-1.5">
                {runOptions.map((opt) => {
                  const isSelected = selectedRunType === opt.value;
                  const isUnavailable = !opt.available;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => !isUnavailable && handleSelectRunType(opt.value)}
                      className={`flex items-center gap-3 px-3.5 py-3 rounded-xl border transition-all text-left ${
                        isSelected
                          ? "border-[#f97316]/40 bg-[#f97316]/8"
                          : isUnavailable
                          ? "opacity-40 cursor-not-allowed"
                          : "cursor-pointer"
                      }`}
                      style={isSelected
                        ? {}
                        : isUnavailable
                        ? { background: "#f8f6f1", borderColor: "#e0dbd0" }
                        : { background: "#f8f6f1", borderColor: "#e0dbd0" }}
                      onMouseEnter={(e) => { if (!isSelected && !isUnavailable) { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; (e.currentTarget as HTMLElement).style.borderColor = "#d6cfc4"; } }}
                      onMouseLeave={(e) => { if (!isSelected && !isUnavailable) { (e.currentTarget as HTMLElement).style.background = "#f8f6f1"; (e.currentTarget as HTMLElement).style.borderColor = "#e0dbd0"; } }}
                    >
                      <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: isSelected ? `${opt.color}20` : "#f0ece4" }}>
                        <i className={`${opt.icon} text-sm`} style={{ color: isSelected ? opt.color : "#a0b0a4" }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-xs font-semibold ${isSelected ? "text-ink" : "text-ink-muted"}`}>{opt.label}</p>
                        {isUnavailable && opt.reason && (
                          <p className="text-[9px] text-ink-faint mt-0.5">{opt.reason}</p>
                        )}
                      </div>
                      {isSelected && <i className="ri-check-line text-[#f97316] text-sm flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {/* Custom label input */}
              {selectedRunType === "custom" && (
                <div>
                  <label className="block text-[10px] font-bold text-ink-muted uppercase tracking-widest mb-1.5">Run Label</label>
                  <input
                    type="text"
                    placeholder="e.g. Fridge circuit, Winch cable..."
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    className="w-full border rounded-xl px-3 py-2.5 text-sm text-ink placeholder-ink-faint focus:outline-none focus:border-[#f97316]/40"
                    style={{ background: "#ffffff", borderColor: "#d6cfc4" }}
                  />
                </div>
              )}

              {/* Sparse build note */}
              {Object.values(selectedSystem.existingComponents).filter(Boolean).length < 2 && (
                <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                  <i className="ri-information-line text-[var(--color-warning)] text-xs mt-0.5 flex-shrink-0" />
                  <p className="text-[10px] text-[color-mix(in_srgb,var(--color-warning)_70%,transparent)] leading-relaxed">
                    Your rig has few components entered — some run options are unavailable. Save as unassigned and assign it later, or <button onClick={() => navigate("/rigs")} className="underline cursor-pointer">add components to your rig</button>.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ── Step: Mismatch warning ── */}
          {step === "mismatch" && (
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-3 px-4 py-4 rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]">
                <div className="w-8 h-8 flex items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)]0/15 flex-shrink-0 mt-0.5">
                  <i className="ri-error-warning-line text-[var(--color-warning)] text-base" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[var(--color-warning)] mb-1">Possible undersized cable</p>
                  <p className="text-xs text-[color-mix(in_srgb,var(--color-warning)_70%,transparent)] leading-relaxed">{mismatchNote}</p>
                </div>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">
                You can recalculate with the correct current, or save anyway — the warning will be flagged in your build for review.
              </p>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-5 py-4 border-t border-white/8 flex gap-2 flex-shrink-0">
          {step === "mismatch" ? (
            <>
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl border border-surface-border text-sm font-semibold text-ink-muted hover:text-ink hover:bg-surface-muted transition-all cursor-pointer whitespace-nowrap"
              >
                Recalculate
              </button>
              <button
                onClick={() => { setSavingAnyway(true); handleSave(true); }}
                disabled={savingAnyway}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white bg-[var(--color-warning)] hover:bg-[color-mix(in_srgb,var(--color-warning)_80%,transparent)] transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {savingAnyway ? <i className="ri-loader-4-line animate-spin" /> : <i className="ri-save-line" />}
                Save Anyway
              </button>
            </>
          ) : step === "run" ? (
            <>
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl border border-surface-border text-sm font-semibold text-ink-muted hover:text-ink hover:bg-surface-muted transition-all cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                onClick={() => handleSave(false)}
                disabled={saving || (selectedRunType === "custom" && !customLabel.trim())}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold text-white bg-[#f97316] hover:bg-[#ea6c0a] transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? <i className="ri-loader-4-line animate-spin" /> : <i className="ri-save-line" />}
                {saving ? "Saving..." : "Save Run"}
              </button>
            </>
          ) : step === "build" ? (
            <button
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-surface-border text-sm font-semibold text-ink-muted hover:text-ink hover:bg-surface-muted transition-all cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
