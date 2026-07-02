/**
 * WaterHeaterFuelModeCard — Inline fuel mode selector for dual-fuel water heaters
 * Shows real-time SoC impact when switching between gas/electric modes
 */
import { FuelMode, FuelSource } from "@/pages/rig-hub/loads/data";

const FUEL_ICONS: Record<FuelSource, string> = {
  gas: "ri-fire-line",
  electric_ac: "ri-flashlight-line",
  electric_dc: "ri-plug-line",
  mixed: "ri-contrast-2-line",
  none: "ri-close-circle-line",
};

const FUEL_COLORS: Record<FuelSource, string> = {
  gas: "#f97316",
  electric_ac: "#0ea5e9",
  electric_dc: "#8b5cf6",
  mixed: "#10b981",
  none: "#9ca3af",
};

interface Props {
  fuelModes: FuelMode[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  color?: string;
}

export default function WaterHeaterFuelModeCard({ fuelModes, selectedIndex, onSelect, color = "#b45309" }: Props) {
  const selected = fuelModes[selectedIndex];

  return (
    <div className="mt-2 rounded-xl border overflow-hidden" style={{ borderColor: "color-mix(in srgb, #0000.08)" }}>
      <div className="px-3 py-2 flex items-center gap-2" style={{ background: "color-mix(in srgb, #0000.02)" }}>
        <i className="ri-settings-3-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
        <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Fuel Mode</p>
      </div>
      <div className="p-2 flex flex-col gap-1.5">
        {fuelModes.map((mode, i) => {
          const fuelColor = FUEL_COLORS[mode.fuel];
          const isSelected = i === selectedIndex;
          return (
            <button
              key={i}
              onClick={() => onSelect(i)}
              className="flex items-center gap-2.5 p-2.5 rounded-lg border text-left cursor-pointer transition-all w-full"
              style={isSelected
                ? { background: `${fuelColor}10`, borderColor: `${fuelColor}35` }
                : { background: "transparent", borderColor: "transparent" }
              }
            >
              <div
                className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
                style={{ background: `${fuelColor}15` }}
              >
                <i className={`${FUEL_ICONS[mode.fuel]} text-[10px]`} style={{ color: fuelColor }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>{mode.label}</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  {mode.watts}W · {Math.round(mode.dutyCycle * 100)}% duty cycle · {Math.round(mode.watts * mode.dutyCycle * 24)}Wh/day
                </p>
              </div>
              {isSelected && (
                <div className="w-4 h-4 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: fuelColor }}>
                  <i className="ri-check-line text-white text-[8px]" />
                </div>
              )}
            </button>
          );
        })}
      </div>
      {selected && (
        <div className="px-3 py-2 border-t" style={{ borderColor: "color-mix(in srgb, #0000.06)", background: "color-mix(in srgb, #0000.02)" }}>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {selected.fuel === "gas"
              ? "Gas mode: minimal DC draw. LPG consumption not tracked in power budget."
              : selected.fuel === "electric_dc"
              ? "DC electric mode: draws directly from battery bank."
              : selected.fuel === "mixed"
              ? "Mixed mode: electric element + gas boost for fastest recovery."
              : "AC electric mode: runs via inverter. Included in AC load total."}
          </p>
        </div>
      )}
    </div>
  );
}