/**
 * ChargingSourcesModal v3 — Redesigned array editor:
 * - No redundant brand/model/watts/qty row (already in header)
 * - Tilt is a 0-90 slider with smart defaults per rig type
 * - Direction is a full compass dial at 15° increments
 * - Mount type on its own full-width row
 * - Ground deploy and portable consolidated into one option
 * - Shade risk on its own row at the bottom
 * - Per-array completion ring (tilt + direction + mount)
 */

import { useState, useEffect, useCallback } from "react";
import { usePalette } from "@/hooks/usePalette";
import ModalShell from "@/components/base/ModalShell";
import { OffGridSystem, generateId } from "@/lib/systemData";
import { P } from "../constants";
import CompassDial from "../primitives/CompassDial";
import TiltSlider from "../primitives/TiltSlider";

interface Props {
  open: boolean;
  onClose: () => void;
  system: OffGridSystem;
  onSave: (patch: Partial<OffGridSystem>) => void;
}

type ArrayItem = NonNullable<OffGridSystem["solarArrays"]> extends (infer U)[] ? U : never;

const SHORE_OPTS = [
  { label: "10A caravan", val: 10, type: "10a_aus" as const },
  { label: "15A heavy", val: 15, type: "15a_standard" as const },
  { label: "32A caravan", val: 32, type: "30a_rv" as const },
  { label: "50A RV", val: 50, type: "50a_rv" as const },
];

// Consolidated mount options — ground deploy and portable merged
const MOUNT_OPTS = [
  { value: "roof_fixed", label: "Fixed roof", icon: "ri-home-3-line" },
  { value: "roof_tilting", label: "Tilting roof", icon: "ri-arrow-up-line" },
  { value: "portable", label: "Portable / Ground", icon: "ri-walk-line" },
  { value: "bimini", label: "Bimini / Arch", icon: "ri-sailboat-line" },
];

const SHADE_OPTS = [
  { value: "low", label: "Mostly open" },
  { value: "medium", label: "Some shade" },
  { value: "high", label: "Heavy shade" },
];

/** Smart tilt default based on rig type */
function getSmartTiltDefault(systemType: string): { deg: number; note: string } | null {
  const flatTypes = ["van", "rv", "motorhome", "caravan", "camper_trailer", "slide_on", "truck_camper", "skoolie"];
  const tiltedTypes = ["cabin", "shed", "tiny_home"];
  if (flatTypes.includes(systemType)) {
    return { deg: 0, note: "Flat mount recommended for vehicles — avoids wind loading and height restrictions." };
  }
  if (tiltedTypes.includes(systemType)) {
    return { deg: 30, note: "Tilted panels optimise output for fixed installations. Adjust for your latitude." };
  }
  return null;
}

/** Optimal direction hint based on hemisphere (rough) */
function getOptimalDirectionNote(locationHint: string | null): { deg: number; note: string } | null {
  if (!locationHint) return null;
  const lower = locationHint.toLowerCase();
  const southernHemisphere = ["australia", "new zealand", "south africa", "argentina", "chile", "brazil", "au", "nz", "za"];
  const isSouthern = southernHemisphere.some((s) => lower.includes(s));
  if (isSouthern) return { deg: 0, note: "Face North for maximum output in the southern hemisphere." };
  return { deg: 180, note: "Face South for maximum output in the northern hemisphere." };
}

function arrayCompletion(arr: ArrayItem): number {
  let score = 0;
  if (arr.tilt != null) score += 33;
  if (arr.orientation != null) score += 33;
  if (arr.mountType) score += 34;
  return score;
}

function overallCompletion(arrays: ArrayItem[]): number {
  const active = arrays.filter((a) => a.active);
  if (active.length === 0) return 0;
  return Math.round(active.reduce((s, a) => s + arrayCompletion(a), 0) / active.length);
}

export default function ChargingSourcesModal({ open, onClose, system, onSave }: Props) {
  const palette = usePalette();

  const [arrays, setArrays] = useState<ArrayItem[]>(system.solarArrays ?? []);
  const [shoreEnabled, setShoreEnabled] = useState(!!system.shorePower?.hasInlet);
  const [shoreAmps, setShoreAmps] = useState(system.shorePower?.inletAmps ?? 15);
  const [shoreType, setShoreType] = useState(system.shorePower?.inletType ?? "15a_standard");

  useEffect(() => {
    if (!open) return;
    const existingArrays = system.solarArrays ?? [];
    if (existingArrays.length === 0) {
      const ec = system.existingComponents;
      if (ec.panels) {
        const smartTilt = getSmartTiltDefault(system.type);
        const seeded: ArrayItem = {
          id: generateId("sa"),
          name: "Roof array",
          panelWatts: ec.panels.watts,
          panelQty: ec.panels.qty,
          panelBrand: ec.panels.brand,
          panelModel: ec.panels.model,
          tilt: ec.panels.tilt ?? smartTilt?.deg ?? null,
          orientation: ec.panels.orientation ?? system.roofDirection ?? null,
          mountType: system.panelMountType ?? "roof_fixed",
          shadeRisk: system.shadeRisk ?? "medium",
          active: true,
        };
        setArrays([seeded]);
      } else {
        setArrays([]);
      }
    } else {
      setArrays(existingArrays);
    }
    setShoreEnabled(!!system.shorePower?.hasInlet);
    setShoreAmps(system.shorePower?.inletAmps ?? 15);
    setShoreType(system.shorePower?.inletType ?? "15a_standard");
  }, [open]);

  const addArray = () => {
    const smartTilt = getSmartTiltDefault(system.type);
    setArrays((prev) => [
      ...prev,
      {
        id: generateId("sa"),
        name: `Array ${prev.length + 1}`,
        panelWatts: 200,
        panelQty: 1,
        panelBrand: "",
        panelModel: "",
        tilt: smartTilt?.deg ?? null,
        orientation: null,
        mountType: null,
        shadeRisk: "medium",
        active: true,
      },
    ]);
  };

  const updateArray = (id: string, patch: Partial<ArrayItem>) => {
    setArrays((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const removeArray = (id: string) => {
    setArrays((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSave = useCallback(() => {
    const patch: Partial<OffGridSystem> = {
      solarArrays: arrays,
      shorePower: shoreEnabled
        ? { hasInlet: true, inletAmps: shoreAmps, inletType: shoreType }
        : null,
    };
    onSave(patch);
    onClose();
  }, [arrays, shoreEnabled, shoreAmps, shoreType, onSave, onClose]);

  const totalW = arrays.filter((a) => a.active).reduce((s, a) => s + a.panelWatts * a.panelQty, 0);
  const overallPct = overallCompletion(arrays);
  const smartTilt = getSmartTiltDefault(system.type);
  const optimalDir = getOptimalDirectionNote(system.locationHint);

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Charging Sources"
      icon="ri-battery-charge-line"
      maxWidth="38rem"
    >
      <div className="px-5 pb-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-extrabold" style={{ color: P.ink }}>Solar arrays</p>
            <p className="text-[10px]" style={{ color: P.inkFaint }}>
              {arrays.length > 0 ? `${arrays.length} array${arrays.length > 1 ? "s" : ""} · ${totalW}W active` : "No arrays yet"}
            </p>
          </div>
          {arrays.length > 0 && (
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 w-20 rounded-full overflow-hidden" style={{ background: P.border }}>
                <div className="h-full rounded-full transition-all" style={{ width: `${overallPct}%`, background: overallPct >= 100 ? "var(--color-success)" : overallPct >= 66 ? "#f59e0b" : "#dc2626" }} />
              </div>
              <span className="text-[10px] font-bold" style={{ color: P.inkFaint }}>{overallPct}%</span>
            </div>
          )}
        </div>

        {/* Array rows */}
        {arrays.map((arr) => (
          <ArrayRow
            key={arr.id}
            array={arr}
            onUpdate={(p) => updateArray(arr.id, p)}
            onRemove={() => removeArray(arr.id)}
            smartTilt={smartTilt}
            optimalDir={optimalDir}
          />
        ))}

        {arrays.length === 0 && (
          <div className="rounded-xl border p-4 text-center" style={{ background: P.surface, borderColor: P.border }}>
            <p className="text-sm" style={{ color: P.inkMuted }}>No solar arrays yet.</p>
            <p className="text-[11px] mt-1" style={{ color: P.inkFaint }}>Add panels in the Components tab first, or create an array here manually.</p>
          </div>
        )}

        <button
          onClick={addArray}
          className="w-full py-2 rounded-lg text-[11px] font-bold border border-dashed cursor-pointer transition-colors"
          style={{ color: P.inkMuted, borderColor: P.border }}
        >
          <i className="ri-add-line mr-1" /> Add solar array
        </button>

        {/* Shore Power */}
        <div className="rounded-xl border p-3" style={{ background: P.surface, borderColor: P.border }}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${palette.learn}12` }}>
                <i className="ri-plug-line text-sm" style={{ color: palette.learn }} />
              </div>
              <div>
                <p className="text-xs font-bold" style={{ color: P.ink }}>Shore power inlet</p>
                <p className="text-[10px]" style={{ color: P.inkFaint }}>
                  {shoreEnabled ? `${shoreAmps}A inlet fitted` : "No AC inlet fitted"}
                </p>
              </div>
            </div>
            <Toggle value={shoreEnabled} onChange={setShoreEnabled} />
          </div>

          {shoreEnabled && (
            <div className="flex flex-wrap gap-2 animate-fade-up">
              {SHORE_OPTS.map((opt) => {
                const sel = shoreAmps === opt.val;
                return (
                  <button
                    key={opt.val}
                    onClick={() => { setShoreAmps(opt.val); setShoreType(opt.type); }}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition-all whitespace-nowrap"
                    style={
                      sel
                        ? { background: P.aSoft, borderColor: P.aMed, color: P.aText }
                        : { background: P.bg, borderColor: P.border, color: P.inkMuted }
                    }
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 pt-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap" style={{ color: P.inkMuted }}>
            Cancel
          </button>
          <button onClick={handleSave} className="px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: palette.learn }}>
            Save
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/* ── Per-array row ─────────────────────────────────────────────────────────── */

function ArrayRow({
  array,
  onUpdate,
  onRemove,
  smartTilt,
  optimalDir,
}: {
  array: ArrayItem;
  onUpdate: (p: Partial<ArrayItem>) => void;
  onRemove: () => void;
  smartTilt: { deg: number; note: string } | null;
  optimalDir: { deg: number; note: string } | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const pct = arrayCompletion(array);

  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: P.bg, borderColor: P.border }}>
      {/* Row header */}
      <div className="flex items-center gap-3 p-3">
        {/* Mini completion ring */}
        <div className="relative w-8 h-8 flex-shrink-0">
          <svg viewBox="0 0 36 36" className="w-8 h-8 -rotate-90">
            <circle cx="18" cy="18" r="14" fill="none" stroke={P.border} strokeWidth="3" />
            <circle
              cx="18" cy="18" r="14" fill="none"
              stroke={pct >= 100 ? "var(--color-success)" : pct >= 66 ? "#f59e0b" : "#dc2626"}
              strokeWidth="3"
              strokeDasharray={`${pct * 0.88} 88`}
              strokeLinecap="round"
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold" style={{ color: P.inkFaint }}>
            {pct}%
          </span>
        </div>

        <button
          onClick={() => onUpdate({ active: !array.active })}
          className="relative w-10 h-5 rounded-full transition-colors flex-shrink-0 cursor-pointer"
          style={{ background: array.active ? "#f59e0b" : P.border }}
        >
          <div className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform" style={{ transform: array.active ? "translateX(20px)" : "translateX(2px)" }} />
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={array.name}
              onChange={(e) => onUpdate({ name: e.target.value })}
              className="text-sm font-bold bg-transparent outline-none min-w-0"
              style={{ color: array.active ? P.ink : P.inkFaint }}
            />
            <span
              className="text-[10px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0"
              style={
                array.active
                  ? { background: "rgba(245,158,11,0.10)", color: "#d97706" }
                  : { background: P.border, color: P.inkFaint }
              }
            >
              {array.active ? "Active" : "Offline"}
            </span>
          </div>
          <p className="text-[11px]" style={{ color: P.inkMuted }}>
            {array.panelQty}× {array.panelWatts}W
            {array.panelBrand ? ` ${array.panelBrand}` : ""}
            {array.panelModel ? ` ${array.panelModel}` : ""}
          </p>
        </div>

        <button
          onClick={() => setExpanded(!expanded)}
          className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
          style={{ color: P.inkFaint }}
        >
          <i className={`ri-${expanded ? "arrow-up-s" : "arrow-down-s"}-line text-sm`} />
        </button>
      </div>

      {/* Expanded config */}
      {expanded && (
        <div className="px-3 pb-4 space-y-4 animate-fade-up border-t" style={{ borderColor: P.border }}>
          {/* Panel spec — qty and watts only (brand/model in header) */}
          <div className="pt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Field label="Brand">
              <input value={array.panelBrand} onChange={(e) => onUpdate({ panelBrand: e.target.value })} className="w-full px-2 py-1.5 rounded-lg text-xs border outline-none" style={{ background: P.surface, borderColor: P.border, color: P.ink }} />
            </Field>
            <Field label="Model">
              <input value={array.panelModel} onChange={(e) => onUpdate({ panelModel: e.target.value })} className="w-full px-2 py-1.5 rounded-lg text-xs border outline-none" style={{ background: P.surface, borderColor: P.border, color: P.ink }} />
            </Field>
            <Field label="Watts each">
              <input type="number" value={array.panelWatts} onChange={(e) => onUpdate({ panelWatts: parseInt(e.target.value || "0", 10) })} className="w-full px-2 py-1.5 rounded-lg text-xs border outline-none" style={{ background: P.surface, borderColor: P.border, color: P.ink }} />
            </Field>
            <Field label="Quantity">
              <input type="number" value={array.panelQty} onChange={(e) => onUpdate({ panelQty: parseInt(e.target.value || "1", 10) })} className="w-full px-2 py-1.5 rounded-lg text-xs border outline-none" style={{ background: P.surface, borderColor: P.border, color: P.ink }} />
            </Field>
          </div>

          {/* Tilt slider */}
          <TiltSlider
            value={array.tilt}
            onChange={(deg) => onUpdate({ tilt: deg })}
            smartDefault={smartTilt?.deg}
            smartDefaultNote={smartTilt?.note}
          />

          {/* Compass dial */}
          <CompassDial
            value={array.orientation}
            onChange={(deg) => onUpdate({ orientation: deg })}
            optimalDeg={optimalDir?.deg}
            optimalNote={optimalDir?.note}
          />

          {/* Mount type — full width row */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: P.inkFaint }}>
              Mount type
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MOUNT_OPTS.map((o) => {
                const isActive = array.mountType === o.value;
                return (
                  <button
                    key={o.value}
                    onClick={() => onUpdate({ mountType: o.value })}
                    className="flex flex-col items-center gap-1 px-2 py-2.5 rounded-xl border cursor-pointer transition-all text-center"
                    style={
                      isActive
                        ? { background: P.aSoft, borderColor: P.aMed, color: P.aText }
                        : { background: P.surface, borderColor: P.border, color: P.inkMuted }
                    }
                  >
                    <i className={`${o.icon} text-sm`} />
                    <span className="text-[10px] font-bold leading-tight">{o.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Shade risk — own row at bottom */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: P.inkFaint }}>
              Shade risk
            </label>
            <div className="flex gap-2">
              {SHADE_OPTS.map((o) => {
                const isActive = array.shadeRisk === o.value;
                return (
                  <button
                    key={o.value}
                    onClick={() => onUpdate({ shadeRisk: o.value as "low" | "medium" | "high" })}
                    className="flex-1 px-2 py-2 rounded-xl text-[11px] font-bold border cursor-pointer transition-all whitespace-nowrap"
                    style={
                      isActive
                        ? { background: P.a, borderColor: P.a, color: "#fff" }
                        : { background: P.surface, borderColor: P.border, color: P.inkMuted }
                    }
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Remove */}
          <button onClick={onRemove} className="text-[11px] font-bold cursor-pointer flex items-center gap-1" style={{ color: "#dc2626" }}>
            <i className="ri-delete-bin-line" /> Remove array
          </button>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-[10px] font-bold uppercase tracking-wider block mb-1" style={{ color: P.inkFaint }}>{label}</label>
      {children}
    </div>
  );
}

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)} className="relative w-11 h-6 rounded-full transition-colors cursor-pointer" style={{ background: value ? P.a : P.border }}>
      <div className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform" style={{ transform: value ? "translateX(22px)" : "translateX(2px)" }} />
    </button>
  );
}