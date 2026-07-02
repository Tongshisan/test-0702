export type ShadeRiskLevel = "none" | "low" | "medium" | "high";

export interface ShadeRiskOption {
  id: ShadeRiskLevel;
  label: string;
  icon: string;
  desc: string;
  panelRec: string;
  wiringRec: string;
  wiringIcon: string;
  color: string;
  bgColor: string;
}

export const SHADE_RISK_OPTIONS: ShadeRiskOption[] = [
  {
    id: "none",
    label: "No Shade",
    icon: "ri-sun-fill",
    desc: "Full sun all day — no obstructions, open sky",
    panelRec: "Any panel type works. Standard monocrystalline is ideal — best efficiency per dollar.",
    wiringRec: "Series wiring recommended — maximises voltage, reduces current and cable losses.",
    wiringIcon: "ri-arrow-right-line",
    color: "#f97316",
    bgColor: "rgba(249,115,22,0.1)",
  },
  {
    id: "low",
    label: "Low Shade",
    icon: "ri-sun-line",
    desc: "Occasional shade — early morning or late afternoon only",
    panelRec: "Standard monocrystalline panels work well. Half-cut cells offer slight improvement.",
    wiringRec: "Series wiring still preferred. Consider series-parallel if shading affects one string.",
    wiringIcon: "ri-arrow-right-line",
    color: "#eab308",
    bgColor: "rgba(234,179,8,0.1)",
  },
  {
    id: "medium",
    label: "Medium Shade",
    icon: "ri-cloud-line",
    desc: "Partial shade during peak hours — trees, buildings, vents",
    panelRec: "Half-cut cell panels strongly recommended — shade on one half doesn't kill the whole panel.",
    wiringRec: "Parallel wiring preferred — shaded panels don't drag down unshaded ones.",
    wiringIcon: "ri-git-branch-line",
    color: "#22c55e",
    bgColor: "rgba(34,197,94,0.1)",
  },
  {
    id: "high",
    label: "High Shade",
    icon: "ri-cloud-fill",
    desc: "Significant shade — mast, boom, rigging, AC units, chimneys, dense trees",
    panelRec: "Half-cut or back-contact panels (SunPower Maxeon). Avoid standard full-cell panels. Consider DC optimisers (SolarEdge, Tigo) or micro-inverters per panel.",
    wiringRec: "Parallel wiring essential. Each panel on its own MPPT input if possible. Never series string in heavy shade.",
    wiringIcon: "ri-git-branch-line",
    color: "#38bdf8",
    bgColor: "rgba(56,189,248,0.1)",
  },
];

interface Props {
  selected?: ShadeRiskLevel;
  value?: ShadeRiskLevel;
  onChange: (level: ShadeRiskLevel) => void;
  color: string;
}

export default function ShadeRiskSelector({ selected, value, onChange, color }: Props) {
  const activeLevel: ShadeRiskLevel = selected ?? value ?? "none";
  const selectedOption = SHADE_RISK_OPTIONS.find((o) => o.id === activeLevel) ?? SHADE_RISK_OPTIONS[0];;

  return (
    <div className="space-y-3">
      <p className="text-xs text-white/40 uppercase tracking-wider mb-2">Shade Risk — select your situation</p>

      {/* Option pills */}
      <div className="flex flex-wrap gap-2 mb-4">
        {SHADE_RISK_OPTIONS.map((opt) => {
          const isSelected = activeLevel === opt.id;
          return (
            <button
              key={opt.id}
              onClick={() => onChange(opt.id)}
              className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-full border transition-all cursor-pointer whitespace-nowrap"
              style={isSelected ? {
                backgroundColor: opt.bgColor,
                borderColor: `${opt.color}50`,
                color: opt.color,
              } : {
                backgroundColor: "rgba(255,255,255,0.04)",
                borderColor: "rgba(255,255,255,0.10)",
                color: "rgba(255,255,255,0.45)",
              }}
            >
              <div className="w-3.5 h-3.5 flex items-center justify-center">
                <i className={`${opt.icon} text-xs`} />
              </div>
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Selected option detail card */}
      <div
        className="rounded-xl p-4 border space-y-3"
        style={{ backgroundColor: selectedOption.bgColor, borderColor: `${selectedOption.color}25` }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{ backgroundColor: `${selectedOption.color}20` }}
          >
            <i className={`${selectedOption.icon} text-sm`} style={{ color: selectedOption.color }} />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">{selectedOption.label}</p>
            <p className="text-xs text-white/45 mt-0.5">{selectedOption.desc}</p>
          </div>
        </div>

        {/* Panel recommendation */}
        <div className="bg-black/20 rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1.5">
            <div className="w-4 h-4 flex items-center justify-center">
              <i className="ri-sun-line text-yellow-400 text-xs" />
            </div>
            <p className="text-xs font-semibold text-white/70 uppercase tracking-wider">Panel Recommendation</p>
          </div>
          <p className="text-xs text-white/60 leading-relaxed">{selectedOption.panelRec}</p>
        </div>

        {/* Wiring recommendation */}
        <div className="bg-black/20 rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1.5">
            <div className="w-4 h-4 flex items-center justify-center">
              <i className={`${selectedOption.wiringIcon} text-xs`} style={{ color: selectedOption.color }} />
            </div>
            <p className="text-xs font-semibold text-white/70 uppercase tracking-wider">Wiring Configuration</p>
          </div>
          <p className="text-xs text-white/60 leading-relaxed">{selectedOption.wiringRec}</p>
        </div>
      </div>
    </div>
  );
}
