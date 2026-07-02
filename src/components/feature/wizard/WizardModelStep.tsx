/**
 * WizardModelStep — pick a specific model for a prebuilt manufacturer.
 */

import { getModelsByBrand, type ManufacturerModel } from "@/lib/manufacturerModels";

interface WizardModelStepProps {
  selectedBrand: string;
  onBack: () => void;
  onSelectModel: (model: ManufacturerModel) => void;
}

export default function WizardModelStep({
  selectedBrand,
  onBack,
  onSelectModel,
}: WizardModelStepProps) {
  const models = getModelsByBrand(selectedBrand);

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
      <div className="mb-4">
        <h2 className="text-xl md:text-2xl font-black mb-1.5" style={{ color: "var(--color-ink)" }}>
          Pick your model
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          We&apos;ll show the known factory electrical spec for confirmation.
        </p>
      </div>
      <div className="flex flex-col gap-2.5">
        {models.map((model) => (
          <button
            key={model.id}
            onClick={() => onSelectModel(model)}
            className="group flex items-start gap-3.5 px-4 py-3.5 rounded-xl border transition-all cursor-pointer text-left hover:-translate-y-0.5 hover:shadow-sm"
            style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
          >
            <div
              className="w-11 h-11 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5 shadow-sm"
              style={{
                background: "color-mix(in srgb, var(--color-success) 7%, transparent)",
                border: "1.5px solid color-mix(in srgb, var(--color-success) 15%, transparent)",
              }}
            >
              <i className="ri-caravan-line text-base" style={{ color: "var(--color-success)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                  {model.model}
                </p>
                <span
                  className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                  style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
                >
                  {model.yearFrom}{model.yearTo ? `–${model.yearTo}` : "+"}
                </span>
              </div>
              <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                {model.country.join(" / ")}
              </p>
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                <span
                  className="text-[9px] font-semibold px-2 py-0.5 rounded-full"
                  style={{ background: "var(--color-surface-alt)", color: "var(--color-ink-muted)" }}
                >
                  {model.factory.batteryAh * model.factory.batteryQty}Ah {model.factory.batteryChemistry.toUpperCase()}
                </span>
                <span
                  className="text-[9px] font-semibold px-2 py-0.5 rounded-full"
                  style={{ background: "var(--color-surface-alt)", color: "var(--color-ink-muted)" }}
                >
                  {model.factory.panelWatts * model.factory.panelQty}W solar
                </span>
                {model.factory.inverterWatts > 0 && (
                  <span
                    className="text-[9px] font-semibold px-2 py-0.5 rounded-full"
                    style={{ background: "var(--color-surface-alt)", color: "var(--color-ink-muted)" }}
                  >
                    {model.factory.inverterWatts}W inverter
                  </span>
                )}
              </div>
            </div>
            <div
              className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity self-center"
              style={{ background: "var(--color-surface-muted)" }}
            >
              <i className="ri-arrow-right-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}