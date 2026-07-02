/**
 * WizardConfirmSpecStep — confirm & edit factory spec for a prebuilt model.
 */

import { getModelById } from "@/lib/manufacturerModels";
import type { EditableSpec } from "./EditableSpec";
import SpecRow from "./SpecRow";

interface WizardConfirmSpecStepProps {
  editableSpec: EditableSpec;
  selectedModelId: string;
  onBack: () => void;
  onContinue: () => void;
}

export default function WizardConfirmSpecStep({
  editableSpec,
  selectedModelId,
  onBack,
  onContinue,
}: WizardConfirmSpecStepProps) {
  const model = getModelById(selectedModelId);
  if (!model) return null;

  const totalAh = editableSpec.batteryAh * editableSpec.batteryQty;
  const usableAh =
    editableSpec.batteryChemistry === "agm" || editableSpec.batteryChemistry === "lead-acid"
      ? Math.round(totalAh * 0.5)
      : Math.round(totalAh * 0.95);
  const totalSolarW = editableSpec.panelWatts * editableSpec.panelQty;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer hover:opacity-70 whitespace-nowrap"
          style={{ color: "var(--color-ink-muted)" }}
        >
          <i className="ri-arrow-left-line" /> Back
        </button>
      </div>

      {/* Hero card */}
      <div
        className="rounded-2xl border p-4 flex items-start gap-3.5"
        style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
      >
        <div
          className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0 shadow-sm"
          style={{
            background: "color-mix(in srgb, var(--color-success) 7%, transparent)",
            border: "1.5px solid color-mix(in srgb, var(--color-success) 15%, transparent)",
          }}
        >
          <i className="ri-building-line text-xl" style={{ color: "var(--color-success)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
            {model.brand} {model.model}
          </p>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <span
              className="text-[9px] font-bold px-2 py-0.5 rounded-full"
              style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
            >
              {editableSpec.batteryChemistry}
            </span>
            <span
              className="text-[9px] font-bold px-2 py-0.5 rounded-full"
              style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
            >
              {model.country.join(" / ")}
            </span>
          </div>
        </div>
      </div>

      <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
        Here&apos;s the typical factory spec. Tap any item to edit if yours is different.
      </p>

      <SpecRow
        icon="ri-battery-2-charge-line"
        label="Battery"
        color="var(--color-success)"
        value={`${totalAh}Ah ${editableSpec.batteryChemistry.toUpperCase()}`}
        sub={`${usableAh}Ah usable`}
      />
      <SpecRow
        icon="ri-sun-line"
        label="Solar"
        color="var(--color-warning)"
        value={`${totalSolarW}W`}
        sub={`${editableSpec.panelQty}x ${editableSpec.panelWatts}W panels`}
      />
      <SpecRow
        icon="ri-cpu-line"
        label="MPPT"
        color="var(--color-learn)"
        value={editableSpec.hasMppt ? `${editableSpec.mpptMaxChargeA}A controller` : "No MPPT from factory"}
        sub={editableSpec.hasMppt ? "Solar charge controller" : "Some models use basic PWM"}
      />
      <SpecRow
        icon="ri-flashlight-line"
        label="Inverter"
        color="var(--color-build)"
        value={editableSpec.hasInverter ? `${editableSpec.inverterWatts}W` : "No inverter from factory"}
        sub={editableSpec.hasInverter ? "AC power output" : "Add one for 240V appliances"}
      />

      {model.knownIssues.length > 0 && (
        <div
          className="rounded-xl border p-3"
          style={{
            background: "color-mix(in srgb, var(--color-warning) 4%, transparent)",
            borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)",
          }}
        >
          <p className="text-[10px] font-black uppercase tracking-wider mb-2" style={{ color: "var(--color-warning)" }}>
            <i className="ri-error-warning-line mr-1" /> Known factory issues
          </p>
          <ul className="space-y-1.5">
            {model.knownIssues.slice(0, 3).map((issue, i) => (
              <li
                key={i}
                className="flex items-start gap-1.5 text-[11px]"
                style={{ color: "var(--color-ink-muted)" }}
              >
                <i
                  className="ri-arrow-right-s-line text-[10px] mt-0.5 flex-shrink-0"
                  style={{ color: "var(--color-warning)" }}
                />
                {issue}
              </li>
            ))}
          </ul>
        </div>
      )}

      <button
        onClick={onContinue}
        className="w-full flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
        style={{ background: "var(--color-success)" }}
      >
        <i className="ri-check-line" /> Looks right — continue
      </button>
    </div>
  );
}