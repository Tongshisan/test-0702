/**
 * EditLoadModal — Inline editor for a single load
 *
 * Lets users adjust watts, qty, hours/day, label, type, and usage mode.
 * Sits within the planner as a quick in-place edit without leaving the flow.
 */

import { useState, useEffect, useRef } from "react";
import type { LoadItem, LoadType, UsageMode } from "@/pages/rig-hub/loads/data";
import { useEscClose } from "@/hooks/useEscClose";
import { useIsMobile } from "@/hooks/useMediaQuery";

interface Props {
  load: LoadItem;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updated: LoadItem) => void;
  onDelete: (id: string) => void;
}

const DC_CATS = ["Lighting","Refrigeration","Electronics","Ventilation","Heating","Plumbing","Navigation","Safety","Entertainment","Tools","Cooking","Climate"];
const AC_CATS = ["Cooking","Refrigeration","Climate","Hot Water","Entertainment","Electronics","Laundry","Power Tools","Plumbing","Transport"];

function formatDuration(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export default function EditLoadModal({ load, isOpen, onClose, onSave, onDelete }: Props) {
  const [label, setLabel] = useState("");
  const [watts, setWatts] = useState(0);
  const [qty, setQty] = useState(1);
  const [hoursPerDay, setHoursPerDay] = useState(0);
  const [lType, setLType] = useState<LoadType>("dc");
  const [category, setCategory] = useState("");
  const [usageMode, setUsageMode] = useState<UsageMode>("continuous");
  const [cycleCount, setCycleCount] = useState(3);
  const [cycleDuration, setCycleDuration] = useState(5);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isMobile = useIsMobile();

  const prevOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !prevOpenRef.current) {
      setLabel(load.label);
      setWatts(load.watts);
      setQty(load.qty);
      setHoursPerDay(load.hoursPerDay);
      setLType(load.type);
      setCategory(load.category);
      setUsageMode(load.usageMode ?? "continuous");
      setCycleCount(load.cycleCount ?? 3);
      setCycleDuration(load.cycleDurationMinutes ?? 5);
      setConfirmDelete(false);
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, load]);

  useEscClose(onClose, { enabled: isOpen });

  if (!isOpen) return null;

  const cats = lType === "dc" ? DC_CATS : AC_CATS;

  const effectiveHours = usageMode === "cyclic"
    ? (cycleCount * cycleDuration) / 60
    : hoursPerDay;

  const dailyWh = watts * effectiveHours * qty;

  const handleSave = () => {
    const updated: LoadItem = {
      ...load,
      label: label.trim() || load.label,
      watts: Math.max(1, watts),
      qty: Math.max(1, qty),
      hoursPerDay: Math.max(0.01, Math.min(24, effectiveHours)),
      type: lType,
      category: category || load.category,
      usageMode,
      cycleCount: usageMode === "cyclic" ? cycleCount : undefined,
      cycleDurationMinutes: usageMode === "cyclic" ? cycleDuration : undefined,
    };
    onSave(updated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[200]" style={{ background: "color-mix(in srgb, #000 40%, transparent)", backdropFilter: "blur(4px)" }} onClick={onClose}>
      <div
        className={`fixed z-[200] flex flex-col overflow-hidden transition-transform duration-300 ease-out ${
          isMobile ? "bottom-0 left-0 right-0 max-h-[90vh] rounded-t-2xl" : "top-0 right-0 h-full w-full max-w-md"
        }`}
        style={{ background: "#fff", border: "1px solid var(--color-surface-border)", borderWidth: isMobile ? "1px 0 0 0" : "0 0 0 1px" }}
      >
        {isMobile && (
          <div className="flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing flex-shrink-0">
            <div className="w-10 h-1 rounded-full" style={{ background: "var(--color-surface-border)" }} />
          </div>
        )}
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-surface-border flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: lType === "dc" ? "rgba(34,197,94,0.1)" : "rgba(139,92,246,0.1)" }}>
              <i className={`${load.icon} text-base`} style={{ color: lType === "dc" ? "var(--color-success)" : "#8b5cf6" }} />
            </div>
            <div>
              <h3 className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Edit Load</h3>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{load.label}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-muted transition-colors cursor-pointer">
            <i className="ri-close-line text-ink-faint" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* Name */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Name</label>
            <input type="text" value={label} onChange={(e) => setLabel(e.target.value)}
              className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none transition-colors"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink)", background: "#fff" }} />
          </div>

          {/* Type */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Type</label>
            <div className="flex gap-2">
              {(["dc", "ac"] as const).map((t) => (
                <button key={t} onClick={() => { setLType(t); setCategory(""); }}
                  className="flex-1 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                  style={lType === t
                    ? { background: t === "dc" ? "rgba(34,197,94,0.08)" : "rgba(139,92,246,0.08)", borderColor: t === "dc" ? "#22c55e40" : "#8b5cf640", color: t === "dc" ? "var(--color-success)" : "#8b5cf6" }
                    : { background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>
                  {t.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Watts + Qty */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Watts</label>
              <input type="number" min={1} value={watts}
                onChange={(e) => setWatts(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none transition-colors"
                style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink)", background: "#fff" }} />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Qty</label>
              <input type="number" min={1} value={qty}
                onChange={(e) => setQty(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none transition-colors"
                style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink)", background: "#fff" }} />
            </div>
          </div>

          {/* Usage Mode */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Usage Mode</label>
            <div className="flex gap-2">
              {(["continuous", "cyclic"] as UsageMode[]).map((mode) => (
                <button key={mode} onClick={() => setUsageMode(mode)}
                  className="flex-1 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
                  style={usageMode === mode
                    ? { background: "rgba(14,165,233,0.08)", borderColor: "rgba(14,165,233,0.25)", color: "#0ea5e9" }
                    : { background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>
                  <i className={`${mode === "cyclic" ? "ri-repeat-line" : "ri-time-line"} text-xs`} />
                  {mode === "cyclic" ? "Cyclic (uses × duration)" : "Continuous (hours/day)"}
                </button>
              ))}
            </div>
          </div>

          {/* Duration */}
          {usageMode === "continuous" ? (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Hours Per Day</label>
              <div className="flex items-center gap-2">
                <input type="range" min="0.25" max="24" step="0.25"
                  value={hoursPerDay}
                  onChange={(e) => setHoursPerDay(parseFloat(e.target.value))}
                  className="flex-1 accent-sky-500"
                />
                <span className="text-xs font-bold w-16 text-right" style={{ color: "var(--color-ink)" }}>
                  {formatDuration(hoursPerDay)}
                </span>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Uses/day</label>
                <input type="number" min={1} max={50} value={cycleCount}
                  onChange={(e) => setCycleCount(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none transition-colors"
                  style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink)", background: "#fff" }} />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Minutes each</label>
                <input type="number" min={1} max={120} value={cycleDuration}
                  onChange={(e) => setCycleDuration(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none transition-colors"
                  style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink)", background: "#fff" }} />
              </div>
            </div>
          )}

          {/* Category */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)}
              className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none transition-colors cursor-pointer"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink)", background: "#fff" }}>
              <option value="">Select category...</option>
              {cats.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Summary */}
          <div className="rounded-xl border p-3 flex items-center justify-between"
            style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)" }}>
            <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Daily consumption</span>
            <span className="text-sm font-bold" style={{ color: lType === "dc" ? "var(--color-success)" : "#8b5cf6" }}>
              {dailyWh >= 1000 ? `${(dailyWh / 1000).toFixed(2)} kWh` : `${Math.round(dailyWh)} Wh`}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 p-4 border-t border-surface-border flex-shrink-0">
          {!confirmDelete ? (
            <button onClick={() => setConfirmDelete(true)}
              className="text-xs font-bold text-[var(--color-danger)] hover:text-[var(--color-danger)] transition-colors cursor-pointer whitespace-nowrap">
              <i className="ri-delete-bin-line mr-1" />Delete
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button onClick={() => { onDelete(load.id); onClose(); }}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--color-danger)]/8 text-[var(--color-danger)] border border-[var(--color-danger)]/20 hover:bg-[var(--color-danger)]/15 transition-colors cursor-pointer whitespace-nowrap">
                Confirm
              </button>
              <button onClick={() => setConfirmDelete(false)}
                className="text-xs font-bold" style={{ color: "var(--color-ink-faint)" }}>
                Cancel
              </button>
            </div>
          )}

          <div className="flex gap-2 ml-auto">
            <button onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap"
              style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}>
              Cancel
            </button>
            <button onClick={handleSave}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap"
              style={{ background: lType === "dc" ? "var(--color-success)" : "#8b5cf6" }}>
              Save Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}