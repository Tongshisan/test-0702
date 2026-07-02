import { useState, useCallback } from "react";
import { useTankLevels, TankType, TankLevel } from "@/hooks/useTankLevels";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "#b45309",
  aSoft: "rgba(180,83,9,0.06)",
  aText: "#92400e",
  ok: "var(--color-success)",
  okBg: "color-mix(in srgb, var(--color-success) 6%, transparent)",
  warn: "var(--color-warning)",
  warnBg: "color-mix(in srgb, var(--color-warning) 6%, transparent)",
  critical: "var(--color-danger)",
  criticalBg: "color-mix(in srgb, var(--color-danger) 6%, transparent)",
};

const TANK_META: Record<TankType, {
  label: string;
  icon: string;
  color: string;
  bg: string;
  emptyIsBad: boolean;
  unit: string;
  defaultCapacity: number;
}> = {
  fresh: { label: "Fresh Water", icon: "ri-drop-line", color: "#0ea5e9", bg: "rgba(14,165,233,0.08)", emptyIsBad: true, unit: "L", defaultCapacity: 80 },
  grey: { label: "Grey Water", icon: "ri-water-flash-line", color: "#78716c", bg: "rgba(120,113,108,0.08)", emptyIsBad: false, unit: "L", defaultCapacity: 60 },
  black: { label: "Black Water", icon: "ri-alert-line", color: "#7c3aed", bg: "rgba(124,58,237,0.08)", emptyIsBad: false, unit: "L", defaultCapacity: 30 },
  lpg: { label: "LPG / Gas", icon: "ri-fire-line", color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 8%, transparent)", emptyIsBad: true, unit: "L", defaultCapacity: 9 },
};

const STATUS_COLORS = {
  ok: P.ok,
  warning: P.warn,
  critical: P.critical,
  unknown: P.inkFaint,
};

/** Approximate conversion: 1 kg LPG ~= 1.96 L water capacity */
const LPG_KG_PER_L = 0.51;

function formatLpg(value: number, inKg: boolean): string {
  if (inKg) {
    return `${(value * LPG_KG_PER_L).toFixed(1)} kg`;
  }
  return `${Math.round(value)} L`;
}

interface AddTankModalProps {
  onClose: () => void;
  onAdd: (tank: { tank_type: TankType; capacity_liters: number; label: string; current_level_liters: number }) => void;
  lpgInKg: boolean;
}

function AddTankModal({ onClose, onAdd, lpgInKg }: AddTankModalProps) {
  const [tankType, setTankType] = useState<TankType>("fresh");
  const [capacity, setCapacity] = useState(TANK_META.fresh.defaultCapacity);
  const [label, setLabel] = useState("");
  const [currentLevel, setCurrentLevel] = useState(0);

  const meta = TANK_META[tankType];
  const isLpg = tankType === "lpg";
  const displayUnit = isLpg && lpgInKg ? "kg" : meta.unit;

  // Convert display value to liters for storage
  const toLiters = (val: number) => isLpg && lpgInKg ? val / LPG_KG_PER_L : val;

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
      <div className="absolute inset-0" style={{ background: "rgba(28,43,30,0.45)", backdropFilter: "blur(8px)" }} onClick={onClose} />
      <div className="relative rounded-2xl border w-full max-w-sm p-4 sm:p-5" style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm font-bold" style={{ color: P.ink }}>Add Tank</p>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: P.inkFaint }}>
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: P.inkMuted }}>Tank Type</label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(TANK_META) as TankType[]).map((t) => {
                const m = TANK_META[t];
                return (
                  <button
                    key={t}
                    onClick={() => { setTankType(t); setCapacity(m.defaultCapacity); }}
                    className="flex items-center gap-2 p-2.5 rounded-xl border text-left cursor-pointer transition-all"
                    style={tankType === t ? { background: m.bg, borderColor: `${m.color}40` } : { background: P.bg, borderColor: P.border }}
                  >
                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: m.bg }}>
                      <i className={`${m.icon} text-xs`} style={{ color: m.color }} />
                    </div>
                    <p className="text-xs font-semibold" style={{ color: P.ink }}>{m.label}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: P.inkMuted }}>Label (optional)</label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={`e.g. Main ${meta.label}`}
              className="w-full px-3 py-2 rounded-xl border text-sm"
              style={{ background: P.bg, borderColor: P.border, color: P.ink }}
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: P.inkMuted }}>
              Capacity ({displayUnit})
              {isLpg && lpgInKg && <span className="font-normal normal-case ml-1" style={{ color: P.inkFaint }}>(stores as liters internally)</span>}
            </label>
            <input
              type="number"
              value={capacity}
              min={1}
              onChange={(e) => setCapacity(Math.max(1, parseFloat(e.target.value) || 1))}
              className="w-full px-3 py-2 rounded-xl border text-sm"
              style={{ background: P.bg, borderColor: P.border, color: P.ink }}
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-1.5" style={{ color: P.inkMuted }}>Current Level ({displayUnit})</label>
            <input
              type="number"
              value={currentLevel}
              min={0}
              max={capacity}
              onChange={(e) => setCurrentLevel(Math.min(capacity, Math.max(0, parseFloat(e.target.value) || 0)))}
              className="w-full px-3 py-2 rounded-xl border text-sm"
              style={{ background: P.bg, borderColor: P.border, color: P.ink }}
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer whitespace-nowrap" style={{ borderColor: P.border, color: P.inkMuted }}>
              Cancel
            </button>
            <button
              onClick={() => onAdd({ tank_type: tankType, capacity_liters: toLiters(capacity), label: label || `${meta.label}`, current_level_liters: toLiters(currentLevel) })}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: meta.color }}
            >
              Add Tank
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface TankCardProps {
  tank: ReturnType<typeof useTankLevels>["tanks"][0];
  onUpdateLevel: (id: string, liters: number) => void;
  onDelete: (id: string) => void;
  lpgInKg: boolean;
}

function TankCard({ tank, onUpdateLevel, onDelete, lpgInKg }: TankCardProps) {
  const meta = TANK_META[tank.tank_type];
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState(tank.current_level_liters ?? 0);

  const pct = tank.percent ?? 0;
  const statusColor = STATUS_COLORS[tank.status];

  const barColor = tank.status === "critical" ? P.critical
    : tank.status === "warning" ? P.warn
    : meta.color;

  const isLpg = tank.tank_type === "lpg";
  const displayUnit = isLpg && lpgInKg ? "kg" : "L";
  const toDisplay = (liters: number) => isLpg && lpgInKg ? liters * LPG_KG_PER_L : liters;
  const toLiters = (display: number) => isLpg && lpgInKg ? display / LPG_KG_PER_L : display;

  const handleSave = () => {
    onUpdateLevel(tank.id, toLiters(editValue));
    setEditing(false);
  };

  return (
    <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: meta.bg }}>
            <i className={`${meta.icon} text-base`} style={{ color: meta.color }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: P.ink }}>{tank.label || meta.label}</p>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{
                background: tank.status === "ok" ? P.okBg : tank.status === "warning" ? P.warnBg : P.criticalBg,
                color: statusColor,
              }}>
                {tank.status.toUpperCase()}
              </span>
              {tank.level_source === "sensor" && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(14,165,233,0.08)", color: "#0ea5e9" }}>
                  SENSOR
                </span>
              )}
            </div>
          </div>
        </div>
        <button onClick={() => onDelete(tank.id)} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0" style={{ color: P.inkFaint }}>
          <i className="ri-delete-bin-line text-xs" />
        </button>
      </div>

      {/* Progress bar */}
      <div className="mb-3">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-semibold" style={{ color: P.inkMuted }}>
            {tank.current_level_liters != null ? `${toDisplay(tank.current_level_liters).toFixed(isLpg && lpgInKg ? 1 : 0)}${displayUnit}` : "—"} / {toDisplay(tank.capacity_liters).toFixed(isLpg && lpgInKg ? 1 : 0)}{displayUnit}
          </span>
          <span className="text-sm font-black" style={{ color: barColor }}>{pct}%</span>
        </div>
        <div className="h-2.5 rounded-full overflow-hidden" style={{ background: "color-mix(in srgb, #0000.06)" }}>
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${pct}%`, background: barColor }}
          />
        </div>
        {!meta.emptyIsBad && (
          <p className="text-[9px] mt-1" style={{ color: P.inkFaint }}>
            {meta.label === "Grey Water" ? "Dump when full" : "Cassette — empty when full"}
          </p>
        )}
      </div>

      {/* Edit level */}
      {editing ? (
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={editValue}
            min={0}
            max={toDisplay(tank.capacity_liters)}
            step={isLpg && lpgInKg ? 0.1 : 1}
            onChange={(e) => setEditValue(Math.min(toDisplay(tank.capacity_liters), Math.max(0, parseFloat(e.target.value) || 0)))}
            className="flex-1 px-3 py-2 rounded-xl border text-sm"
            style={{ background: P.bg, borderColor: P.border, color: P.ink }}
            autoFocus
          />
          <span className="text-xs" style={{ color: P.inkMuted }}>{displayUnit}</span>
          <button onClick={handleSave} className="px-3 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: meta.color }}>
            Save
          </button>
          <button onClick={() => setEditing(false)} className="px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap" style={{ color: P.inkMuted }}>
            Cancel
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => { setEditValue(toDisplay(tank.current_level_liters ?? 0)); setEditing(true); }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap"
            style={{ borderColor: P.border, color: P.inkMuted }}
          >
            <i className="ri-pencil-line text-[10px]" />Update Level
          </button>
          {(tank.tank_type === "grey" || tank.tank_type === "black") && (
            <button
              onClick={() => onUpdateLevel(tank.id, 0)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap"
              style={{ borderColor: "rgba(14,165,233,0.3)", color: "#0ea5e9" }}
            >
              <i className="ri-refresh-line text-[10px]" />Dumped
            </button>
          )}
          {tank.tank_type === "fresh" && (
            <button
              onClick={() => onUpdateLevel(tank.id, tank.capacity_liters)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer whitespace-nowrap"
              style={{ borderColor: "rgba(14,165,233,0.3)", color: "#0ea5e9" }}
            >
              <i className="ri-drop-fill text-[10px]" />Refilled
            </button>
          )}
        </div>
      )}

      {tank.last_updated && (
        <p className="text-[9px] mt-2" style={{ color: P.inkFaint }}>
          Updated {new Date(tank.last_updated).toLocaleString()}
        </p>
      )}
    </div>
  );
}

interface Props {
  systemId: string;
}

export default function TankManagerPanel({ systemId }: Props) {
  const { tanks, loading, saving, upsertTank, updateLevel, deleteTank, getAutonomy } = useTankLevels(systemId);
  const [showAddModal, setShowAddModal] = useState(false);
  const [lpgInKg, setLpgInKg] = useState(false);

  const autonomy = getAutonomy();

  const handleAdd = useCallback(async (data: { tank_type: TankType; capacity_liters: number; label: string; current_level_liters: number }) => {
    await upsertTank({
      tank_type: data.tank_type,
      capacity_liters: data.capacity_liters,
      label: data.label,
      current_level_liters: data.current_level_liters,
      display_order: tanks.length,
      level_source: "manual",
    });
    setShowAddModal(false);
  }, [upsertTank, tanks.length]);

  const handleDelete = useCallback(async (id: string) => {
    if (!confirm("Remove this tank?")) return;
    await deleteTank(id);
  }, [deleteTank]);

  const hasLpg = tanks.some((t) => t.tank_type === "lpg");

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "rgba(14,165,233,0.08)" }}>
            <i className="ri-drop-line text-base" style={{ color: "#0ea5e9" }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: P.ink }}>Water & Gas Tanks</p>
            <p className="text-[10px]" style={{ color: P.inkFaint }}>
              {tanks.length > 0 ? `${tanks.length} tank${tanks.length > 1 ? "s" : ""} tracked` : "No tanks configured"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasLpg && (
            <button
              onClick={() => setLpgInKg((v) => !v)}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[10px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0 transition-all"
              style={{ borderColor: "rgba(249,115,22,0.3)", color: "var(--color-warning)", background: "rgba(249,115,22,0.06)" }}
              title="Toggle LPG display unit"
            >
              <i className={`${lpgInKg ? "ri-scales-line" : "ri-flask-line"} text-[10px]`} />
              {lpgInKg ? "kg" : "Liters"}
            </button>
          )}
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
            style={{ background: "#0ea5e9" }}
          >
            <i className="ri-add-line text-xs" />Add Tank
          </button>
        </div>
      </div>

      {/* Autonomy summary */}
      {tanks.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {([
            { key: "fresh", label: "Fresh", icon: "ri-drop-line", color: "#0ea5e9" },
            { key: "grey", label: "Grey", icon: "ri-water-flash-line", color: "#78716c" },
            { key: "black", label: "Black", icon: "ri-alert-line", color: "#7c3aed" },
            { key: "lpg", label: "LPG", icon: "ri-fire-line", color: "var(--color-warning)" },
          ] as const).map(({ key, label, icon, color }) => {
            const a = autonomy[key];
            const hasTank = tanks.some((t) => t.tank_type === key);
            if (!hasTank) return null;
            return (
              <div key={key} className="flex flex-col items-center gap-1 p-3 rounded-xl border" style={{ background: P.bg, borderColor: P.border }}>
                <i className={`${icon} text-xs`} style={{ color }} />
                <p className="text-base font-black leading-none" style={{ color: a.status === "critical" ? P.critical : a.status === "warning" ? P.warn : P.ink }}>
                  {a.days != null ? `${a.days}d` : "—"}
                </p>
                <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: P.inkFaint }}>{label}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Tank cards */}
      {loading ? (
        <div className="flex items-center justify-center py-8">
          <i className="ri-loader-4-line animate-spin text-lg" style={{ color: P.inkFaint }} />
        </div>
      ) : tanks.length === 0 ? (
        <div className="rounded-2xl border p-6 text-center" style={{ background: P.bg, borderColor: P.border }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl mx-auto mb-3" style={{ background: "rgba(14,165,233,0.08)" }}>
            <i className="ri-drop-line text-xl" style={{ color: "#0ea5e9" }} />
          </div>
          <p className="text-sm font-semibold mb-1" style={{ color: P.ink }}>No tanks configured</p>
          <p className="text-xs mb-4" style={{ color: P.inkMuted }}>Add your fresh water, grey water, black water, and LPG tanks to track levels and get autonomy estimates.</p>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap mx-auto"
            style={{ background: "#0ea5e9" }}
          >
            <i className="ri-add-line text-xs" />Add First Tank
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {tanks.map((tank) => (
            <TankCard
              key={tank.id}
              tank={tank}
              onUpdateLevel={updateLevel}
              onDelete={handleDelete}
              lpgInKg={lpgInKg}
            />
          ))}
        </div>
      )}

      {/* LPG legal fill note */}
      {hasLpg && (
        <div className="flex items-start gap-2.5 p-3 rounded-xl border" style={{ background: "rgba(249,115,22,0.04)", borderColor: "rgba(249,115,22,0.2)" }}>
          <i className="ri-information-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
          <p className="text-[11px] leading-relaxed" style={{ color: "#92400e" }}>
            <strong>LPG note:</strong> Cylinders are legally filled to 80% of geometric capacity to allow for expansion. A reading of 80% means your cylinder is legally full.
            {lpgInKg && " Displayed in kg for convenience (1 kg ≈ 1.96 L water capacity)."}
          </p>
        </div>
      )}

      {saving && (
        <div className="flex items-center gap-2 text-xs" style={{ color: P.inkFaint }}>
          <i className="ri-loader-4-line animate-spin text-xs" />Saving...
        </div>
      )}

      {showAddModal && (
        <AddTankModal onClose={() => setShowAddModal(false)} onAdd={handleAdd} lpgInKg={lpgInKg} />
      )}
    </div>
  );
}