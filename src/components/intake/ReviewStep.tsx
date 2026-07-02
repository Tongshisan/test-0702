import type { ParsedResult } from "./IntakeTypes";
import { generateWireTopology } from "@/lib/buildPhotos";
import { inferVoltage } from "./inferVoltage";

type VoltageNum = 12 | 24 | 48;

interface EditFieldProps {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; type?: "text" | "number"; unit?: string; hint?: string;
}

export function EditField({ label, value, onChange, placeholder, type = "text", unit, hint }: EditFieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0a89e" }}>{label}</label>
      <div className="flex items-center gap-1">
        <input type={type} value={value} onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder ?? "—"}
          className="flex-1 px-2.5 py-1.5 rounded-lg text-xs outline-none"
          style={{ background: "#f8f6f1", border: "1px solid #e0dbd0", color: "#1c2b1e" }}
          onFocus={(e) => { e.currentTarget.style.borderColor = "var(--color-learn)"; }}
          onBlur={(e) => { e.currentTarget.style.borderColor = "#e0dbd0"; }}
        />
        {unit && <span className="text-[10px] font-semibold flex-shrink-0" style={{ color: "#9a9a8a" }}>{unit}</span>}
      </div>
      {hint && <p className="text-[9px]" style={{ color: "#b0a898" }}>{hint}</p>}
    </div>
  );
}

export function SelectField<T extends string>({ label, value, onChange, options }: {
  label: string; value: T | ""; onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0a89e" }}>{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}
        className="px-2.5 py-1.5 rounded-lg text-xs outline-none cursor-pointer"
        style={{ background: "#f8f6f1", border: "1px solid #e0dbd0", color: value ? "#1c2b1e" : "#b0a898" }}>
        <option value="">— Not set —</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

export function ConfidenceBadge({ score, label }: { score: number; label: string }) {
  const color = score >= 70 ? "var(--color-success)" : score >= 40 ? "var(--color-warning)" : "var(--color-danger)";
  const icon = score >= 70 ? "ri-check-line" : score >= 40 ? "ri-question-line" : "ri-close-line";
  return (
    <div className="flex items-center gap-1.5 px-2 py-1 rounded-full border" style={{ borderColor: `${color}25`, background: `${color}08` }}>
      <i className={`${icon} text-[10px]`} style={{ color }} />
      {label && <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>{label}</span>}
      <span className="text-[10px] font-black" style={{ color }}>{score}%</span>
    </div>
  );
}

export function VoltageInferenceBanner({ voltage, confidence, reason, source, color, onOverride }: {
  voltage: VoltageNum; confidence: string; reason: string; source: string;
  color: string; onOverride: () => void;
}) {
  const icon = confidence === "confirmed" ? "ri-check-double-line"
    : confidence === "likely" ? "ri-sparkling-2-line" : "ri-question-line";
  const sourceLabel: Record<string, string> = {
    battery: "Battery specs", inverter: "Inverter specs", mppt: "MPPT specs",
    panels: "Panel specs", text: "Your description", build_type: "Build type", default: "Default",
  };
  return (
    <div className="flex items-start gap-3 px-3.5 py-3 rounded-xl border" style={{ background: `${color}06`, borderColor: `${color}25` }}>
      <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${color}15` }}>
        <i className={`${icon} text-sm`} style={{ color }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-sm font-black" style={{ color }}>{voltage}V</span>
          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full capitalize" style={{ background: `${color}12`, color }}>{confidence}</span>
          <span className="text-[9px]" style={{ color: "#b0a898" }}>from {sourceLabel[source] ?? source}</span>
        </div>
        <p className="text-[10px] leading-snug" style={{ color: "var(--color-ink-muted)" }}>{reason}</p>
      </div>
      {confidence !== "confirmed" && (
        <button onClick={onOverride} className="text-[10px] font-semibold cursor-pointer flex-shrink-0 whitespace-nowrap" style={{ color: "#a0a89e" }}>
          Change
        </button>
      )}
    </div>
  );
}

export interface ReviewState {
  editVehicleMake: string; setEditVehicleMake: (v: string) => void;
  editVehicleModel: string; setEditVehicleModel: (v: string) => void;
  editVehicleYear: string; setEditVehicleYear: (v: string) => void;
  editVehicleColor: string; setEditVehicleColor: (v: string) => void;
  editAltAmps: string; setEditAltAmps: (v: string) => void;
  editAltType: "standard" | "smart" | "variable" | ""; setEditAltType: (v: "standard" | "smart" | "variable") => void;
  editEngineType: "diesel" | "petrol" | "outboard" | "inboard" | ""; setEditEngineType: (v: "diesel" | "petrol" | "outboard" | "inboard") => void;
  editVoltage: VoltageNum; setEditVoltage: (v: VoltageNum) => void;
  editVoltageOverridden: boolean; setEditVoltageOverridden: (v: boolean) => void;
  editBattBrand: string; setEditBattBrand: (v: string) => void;
  editBattModel: string; setEditBattModel: (v: string) => void;
  editBattAh: string; setEditBattAh: (v: string) => void;
  editBattQty: string; setEditBattQty: (v: string) => void;
  editBattChem: "lifepo4" | "agm" | "lead-acid" | "gel" | ""; setEditBattChem: (v: "lifepo4" | "agm" | "lead-acid" | "gel") => void;
  editPanelBrand: string; setEditPanelBrand: (v: string) => void;
  editPanelModel: string; setEditPanelModel: (v: string) => void;
  editPanelWatts: string; setEditPanelWatts: (v: string) => void;
  editPanelQty: string; setEditPanelQty: (v: string) => void;
  editPanelVoc: string; setEditPanelVoc: (v: string) => void;
  editPanelIsc: string; setEditPanelIsc: (v: string) => void;
  editMpptBrand: string; setEditMpptBrand: (v: string) => void;
  editMpptModel: string; setEditMpptModel: (v: string) => void;
  editMpptA: string; setEditMpptA: (v: string) => void;
  editMpptV: string; setEditMpptV: (v: string) => void;
  editInvBrand: string; setEditInvBrand: (v: string) => void;
  editInvModel: string; setEditInvModel: (v: string) => void;
  editInvWatts: string; setEditInvWatts: (v: string) => void;
  editInvType: "pure-sine" | "modified-sine" | "inverter-charger" | "all-in-one" | ""; setEditInvType: (v: "pure-sine" | "modified-sine" | "inverter-charger" | "all-in-one") => void;
  editDcdcBrand: string; setEditDcdcBrand: (v: string) => void;
  editDcdcModel: string; setEditDcdcModel: (v: string) => void;
  editDcdcA: string; setEditDcdcA: (v: string) => void;
}

interface ReviewStepProps {
  mergedResult: ParsedResult | null;
  state: ReviewState;
  accentColor: string;
  metaIcon: string;
  buildType: string;
  textDescription: string;
}

export default function ReviewStep({ mergedResult, state, accentColor, metaIcon, buildType, textDescription }: ReviewStepProps) {
  const {
    editVehicleMake, setEditVehicleMake, editVehicleModel, setEditVehicleModel,
    editVehicleYear, setEditVehicleYear, editVehicleColor, setEditVehicleColor,
    editAltAmps, setEditAltAmps, editAltType, setEditAltType, editEngineType, setEditEngineType,
    editVoltage, setEditVoltage, editVoltageOverridden, setEditVoltageOverridden,
    editBattBrand, setEditBattBrand, editBattModel, setEditBattModel,
    editBattAh, setEditBattAh, editBattQty, setEditBattQty, editBattChem, setEditBattChem,
    editPanelBrand, setEditPanelBrand, editPanelModel, setEditPanelModel,
    editPanelWatts, setEditPanelWatts, editPanelQty, setEditPanelQty,
    editPanelVoc, setEditPanelVoc, editPanelIsc, setEditPanelIsc,
    editMpptBrand, setEditMpptBrand, editMpptModel, setEditMpptModel,
    editMpptA, setEditMpptA, editMpptV, setEditMpptV,
    editInvBrand, setEditInvBrand, editInvModel, setEditInvModel,
    editInvWatts, setEditInvWatts, editInvType, setEditInvType,
    editDcdcBrand, setEditDcdcBrand, editDcdcModel, setEditDcdcModel, editDcdcA, setEditDcdcA,
  } = state;

  const inference = inferVoltage({
    buildType,
    batteryVoltage: mergedResult?.batteryVoltage ?? null,
    inverterWatts: editInvWatts ? Number(editInvWatts) : null,
    mpptModel: editMpptModel || null,
    mpptMaxPvV: editMpptV ? Number(editMpptV) : null,
    panelWatts: editPanelWatts ? Number(editPanelWatts) : null,
    panelQty: editPanelQty ? Number(editPanelQty) : null,
    panelVoc: editPanelVoc ? Number(editPanelVoc) : null,
    textDescription,
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <p className="text-sm font-extrabold mb-0.5" style={{ color: "var(--color-ink)" }}>Review your build</p>
          <p className="text-xs" style={{ color: "#7a8a7c" }}>Edit anything that&apos;s wrong — update anytime from the dashboard.</p>
        </div>
        {mergedResult && <ConfidenceBadge score={mergedResult.confidence.vehicle} label="Vehicle" />}
      </div>

      {!editVoltageOverridden ? (
        <VoltageInferenceBanner
          voltage={inference.voltage} confidence={inference.confidence}
          reason={inference.reason} source={inference.source} color={accentColor}
          onOverride={() => { setEditVoltageOverridden(true); setEditVoltage(inference.voltage); }}
        />
      ) : (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "#a0a89e" }}>System voltage</p>
          <div className="flex gap-2">
            {([12, 24, 48] as const).map((v) => (
              <button key={v} onClick={() => setEditVoltage(v)}
                className="flex-1 py-1.5 rounded-lg border text-[10px] font-bold cursor-pointer"
                style={editVoltage === v ? { background: `${accentColor}10`, borderColor: `${accentColor}40`, color: accentColor } : { background: "#faf8f4", borderColor: "#e0dbd0", color: "#9a9a8a" }}>
                {v}V
              </button>
            ))}
          </div>
          <button onClick={() => setEditVoltageOverridden(false)} className="text-[9px] mt-1 cursor-pointer" style={{ color: "#a0a89e" }}>← Back to suggestion</button>
        </div>
      )}

      <div className="rounded-2xl border overflow-hidden" style={{ borderColor: "#e0dbd0" }}>
        <div className="flex items-center gap-2 px-4 py-2.5 border-b" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
          <i className={`${metaIcon} text-sm`} style={{ color: accentColor }} />
          <p className="text-xs font-bold flex-1" style={{ color: "var(--color-ink)" }}>Vehicle & Alternator</p>
          {editAltType === "smart" && <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(234,179,8,0.12)", color: "#ca8a04" }}>Smart alt</span>}
        </div>
        <div className="p-4 grid grid-cols-2 gap-3">
          <EditField label="Make" value={editVehicleMake} onChange={setEditVehicleMake} placeholder="e.g. Toyota" />
          <EditField label="Model" value={editVehicleModel} onChange={setEditVehicleModel} placeholder="e.g. HiLux" />
          <EditField label="Year" value={editVehicleYear} onChange={setEditVehicleYear} placeholder="e.g. 2020" />
          <EditField label="Colour" value={editVehicleColor} onChange={setEditVehicleColor} placeholder="e.g. White" />
          <EditField label="Alternator amps" value={editAltAmps} onChange={setEditAltAmps} placeholder="120" type="number" unit="A" hint="Std: 80-120A · 4WD: 100-160A" />
          <SelectField<"standard" | "smart" | "variable"> label="Alternator type" value={editAltType} onChange={setEditAltType}
            options={[{ value: "standard", label: "Standard" }, { value: "smart", label: "Smart / Variable" }, { value: "variable", label: "Variable voltage" }]} />
          <SelectField<"diesel" | "petrol" | "outboard" | "inboard"> label="Engine" value={editEngineType} onChange={setEditEngineType}
            options={[{ value: "diesel", label: "Diesel" }, { value: "petrol", label: "Petrol" }, { value: "outboard", label: "Outboard" }, { value: "inboard", label: "Inboard" }]} />
        </div>
      </div>

      <div className="rounded-2xl border overflow-hidden" style={{ borderColor: "#e0dbd0" }}>
        <div className="flex items-center gap-2 px-4 py-2.5 border-b" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
          <i className="ri-battery-line text-sm" style={{ color: "var(--color-success)" }} />
          <p className="text-xs font-bold flex-1" style={{ color: "var(--color-ink)" }}>Battery Bank</p>
          {mergedResult && <ConfidenceBadge score={mergedResult.confidence.battery} label="" />}
        </div>
        <div className="p-4 grid grid-cols-2 gap-3">
          <EditField label="Brand" value={editBattBrand} onChange={setEditBattBrand} placeholder="e.g. Victron" />
          <EditField label="Model" value={editBattModel} onChange={setEditBattModel} placeholder="e.g. 200Ah Smart" />
          <EditField label="Capacity" value={editBattAh} onChange={setEditBattAh} placeholder="200" type="number" unit="Ah" />
          <EditField label="Qty" value={editBattQty} onChange={setEditBattQty} placeholder="1" type="number" unit="×" />
          <div className="col-span-2">
            <SelectField<"lifepo4" | "agm" | "lead-acid" | "gel"> label="Chemistry" value={editBattChem} onChange={setEditBattChem}
              options={[{ value: "lifepo4", label: "LiFePO4 (Lithium Iron)" }, { value: "agm", label: "AGM" }, { value: "lead-acid", label: "Lead-Acid" }, { value: "gel", label: "Gel" }]} />
          </div>
        </div>
      </div>

      <div className="rounded-2xl border overflow-hidden" style={{ borderColor: "#e0dbd0" }}>
        <div className="flex items-center gap-2 px-4 py-2.5 border-b" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
          <i className="ri-sun-line text-sm" style={{ color: "#eab308" }} />
          <p className="text-xs font-bold flex-1" style={{ color: "var(--color-ink)" }}>Solar Panels</p>
          {mergedResult && <ConfidenceBadge score={mergedResult.confidence.panels} label="" />}
        </div>
        <div className="p-4 grid grid-cols-2 gap-3">
          <EditField label="Brand" value={editPanelBrand} onChange={setEditPanelBrand} placeholder="e.g. Renogy" />
          <EditField label="Model" value={editPanelModel} onChange={setEditPanelModel} placeholder="e.g. 200W Mono" />
          <EditField label="Watts/panel" value={editPanelWatts} onChange={setEditPanelWatts} placeholder="200" type="number" unit="W" />
          <EditField label="Qty" value={editPanelQty} onChange={setEditPanelQty} placeholder="2" type="number" unit="×" />
          <EditField label="Voc" value={editPanelVoc} onChange={setEditPanelVoc} placeholder="Optional" type="number" unit="V" hint="Open circuit voltage" />
          <EditField label="Isc" value={editPanelIsc} onChange={setEditPanelIsc} placeholder="Optional" type="number" unit="A" hint="Short circuit current" />
        </div>
      </div>

      <div className="rounded-2xl border overflow-hidden" style={{ borderColor: "#e0dbd0" }}>
        <div className="flex items-center gap-2 px-4 py-2.5 border-b" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
          <i className="ri-cpu-line text-sm" style={{ color: "var(--color-warning)" }} />
          <p className="text-xs font-bold flex-1" style={{ color: "var(--color-ink)" }}>MPPT Controller</p>
          {mergedResult && <ConfidenceBadge score={mergedResult.confidence.mppt} label="" />}
        </div>
        <div className="p-4 grid grid-cols-2 gap-3">
          <EditField label="Brand" value={editMpptBrand} onChange={setEditMpptBrand} placeholder="e.g. Victron" />
          <EditField label="Model" value={editMpptModel} onChange={setEditMpptModel} placeholder="e.g. 75/50" />
          <EditField label="Max charge" value={editMpptA} onChange={setEditMpptA} placeholder="40" type="number" unit="A" />
          <EditField label="Max PV input" value={editMpptV} onChange={setEditMpptV} placeholder="150" type="number" unit="V" />
        </div>
      </div>

      <div className="rounded-2xl border overflow-hidden" style={{ borderColor: "#e0dbd0" }}>
        <div className="flex items-center gap-2 px-4 py-2.5 border-b" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
          <i className="ri-flashlight-line text-sm" style={{ color: "#818cf8" }} />
          <p className="text-xs font-bold flex-1" style={{ color: "var(--color-ink)" }}>Inverter</p>
          {mergedResult && <ConfidenceBadge score={mergedResult.confidence.inverter} label="" />}
        </div>
        <div className="p-4 grid grid-cols-2 gap-3">
          <EditField label="Brand" value={editInvBrand} onChange={setEditInvBrand} placeholder="e.g. Victron" />
          <EditField label="Model" value={editInvModel} onChange={setEditInvModel} placeholder="e.g. Phoenix 2000" />
          <EditField label="Watts" value={editInvWatts} onChange={setEditInvWatts} placeholder="2000" type="number" unit="W" />
          <SelectField<"pure-sine" | "modified-sine" | "inverter-charger" | "all-in-one"> label="Type" value={editInvType} onChange={setEditInvType}
            options={[{ value: "pure-sine", label: "Pure Sine Wave" }, { value: "modified-sine", label: "Modified Sine" }, { value: "inverter-charger", label: "Inverter-Charger" }, { value: "all-in-one", label: "All-in-One" }]} />
        </div>
      </div>

      <div className="rounded-2xl border overflow-hidden" style={{ borderColor: "#e0dbd0" }}>
        <div className="flex items-center gap-2 px-4 py-2.5 border-b" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
          <i className="ri-refresh-line text-sm" style={{ color: "#38bdf8" }} />
          <p className="text-xs font-bold flex-1" style={{ color: "var(--color-ink)" }}>DC-DC Charger (B2B)</p>
          {mergedResult && <ConfidenceBadge score={mergedResult.confidence.dcdc} label="" />}
        </div>
        <div className="p-4 grid grid-cols-2 gap-3">
          <EditField label="Brand" value={editDcdcBrand} onChange={setEditDcdcBrand} placeholder="e.g. Redarc" />
          <EditField label="Model" value={editDcdcModel} onChange={setEditDcdcModel} placeholder="e.g. BCDC1225D" />
          <div className="col-span-2">
            <EditField label="Output amps" value={editDcdcA} onChange={setEditDcdcA} placeholder="25" type="number" unit="A" />
          </div>
        </div>
      </div>

      {(editBattAh || editMpptA || editInvWatts) && (() => {
        const topo = generateWireTopology(
          editBattAh ? Number(editBattAh) : null, editBattChem || null,
          editMpptA ? Number(editMpptA) : null, editMpptModel || null,
          editInvWatts ? Number(editInvWatts) : null, editDcdcA ? Number(editDcdcA) : null,
          editVoltage, !!editAltAmps,
        );
        return (
          <div className="rounded-2xl border overflow-hidden" style={{ borderColor: "#e0dbd0" }}>
            <div className="flex items-center gap-2 px-4 py-2.5 border-b" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
              <i className="ri-git-branch-line text-sm" style={{ color: "var(--color-success)" }} />
              <p className="text-xs font-bold flex-1" style={{ color: "var(--color-ink)" }}>Wiring topology (auto-generated)</p>
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.1)", color: "var(--color-success)" }}>Seed data</span>
            </div>
            <div className="p-4 flex flex-col gap-2">
              {topo.connections.map((c, i) => (
                <div key={i} className="flex items-start gap-2">
                  <i className="ri-arrow-right-line text-[10px] flex-shrink-0 mt-0.5" style={{ color: "var(--color-success)" }} />
                  <p className="text-[10px] leading-snug font-mono" style={{ color: "#3d6b47" }}>{c}</p>
                </div>
              ))}
              {topo.notes.map((n, i) => (
                <div key={`n-${i}`} className="flex items-start gap-2 mt-1">
                  <i className="ri-information-line text-[10px] flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                  <p className="text-[10px] leading-snug" style={{ color: "#7a8a7c" }}>{n}</p>
                </div>
              ))}
            </div>
          </div>
        );
      })()}
    </div>
  );
}