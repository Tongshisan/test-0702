import { SetupId } from "@/components/setup/data";
import RoofDirectionDial from "@/components/setup/RoofDirectionDial";
import ShadeRiskSelector, { ShadeRiskLevel } from "@/components/setup/ShadeRiskSelector";

interface MountOption {
  id: string;
  label: string;
  shortLabel: string;
  clearance: string;
  tempRange: string;
  efficiencyLoss: string;
  description: string;
  examples: string;
  icon: string;
}

const MOUNT_OPTIONS: MountOption[] = [
  {
    id: "elevated",
    label: "Elevated",
    shortLabel: "Elevated",
    clearance: "100mm+",
    tempRange: "45–60°C",
    efficiencyLoss: "8–14%",
    description: "Roof rack, open frame or tilted mount with 100mm+ clearance. In full sun, panel temp may reach 45°C–60°C. This can reduce output by 8–14% compared to rated power.",
    examples: "4WD Roof Rack, Tilted Ground Array, Raised Cabin Roof.",
    icon: "ri-arrow-up-line",
  },
  {
    id: "bracket",
    label: "Bracket",
    shortLabel: "Bracket",
    clearance: "30–80mm",
    tempRange: "55–70°C",
    efficiencyLoss: "12–18%",
    description: "Standard roof bracket mount with 30–80mm gap. Moderate airflow under panels. Common on vans, RVs and shed roofs. Panel temps run higher than elevated mounts.",
    examples: "Van Roof Brackets, RV Roof Rails, Shed Roof Standoffs.",
    icon: "ri-layout-top-line",
  },
  {
    id: "flush-bonded",
    label: "Flush / Bonded",
    shortLabel: "Flush / Bonded",
    clearance: "0–10mm",
    tempRange: "65–80°C",
    efficiencyLoss: "15–25%",
    description: "Panels bonded or flush-mounted directly to the surface with minimal or no air gap. Highest operating temperatures — significant efficiency loss in hot conditions.",
    examples: "Flexible Panels on Bimini, Bonded Van Roof, Integrated Roof Tiles.",
    icon: "ri-subtract-line",
  },
];

interface Props {
  mountTypes: { id: string; label: string }[];
  selected: string;
  onChange: (id: string) => void;
  tilt: number;
  onTiltChange: (val: number) => void;
  roofDirection: number;
  onRoofDirectionChange: (val: number) => void;
  shadeRisk: ShadeRiskLevel;
  onShadeRiskChange: (val: ShadeRiskLevel) => void;
  notes: string;
  color: string;
  setupId: SetupId;
  lat: number | null;
}

// Map legacy mount type IDs to the new 3-option system
function mapToMountOption(legacyId: string): string {
  const map: Record<string, string> = {
    "flush-roof": "bracket",
    "tilt-rack": "elevated",
    "portable": "elevated",
    "awning-portable": "elevated",
    "bimini": "flush-bonded",
    "stern-arch": "bracket",
    "deck-fixed": "bracket",
    "flexible": "flush-bonded",
    "roof-fixed": "bracket",
    "ground-fixed": "elevated",
    "ground-tracking": "elevated",
  };
  return map[legacyId] || "bracket";
}

export default function PanelMountSelector({
  selected,
  onChange,
  tilt,
  onTiltChange,
  roofDirection,
  onRoofDirectionChange,
  shadeRisk,
  onShadeRiskChange,
  notes,
  color,
  setupId,
  lat,
}: Props) {
  const isFixed = setupId === "cabin" || setupId === "shed";

  // Normalise selected to one of the 3 options
  const normSelected = MOUNT_OPTIONS.find((o) => o.id === selected)
    ? selected
    : mapToMountOption(selected);

  const activeMountOption = MOUNT_OPTIONS.find((o) => o.id === normSelected) || MOUNT_OPTIONS[1];

  const handleSelect = (id: string) => {
    onChange(id);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${color}20` }}>
            <i className="ri-sun-line text-sm" style={{ color }} />
          </div>
          Panel Configuration
        </h3>
      </div>

      {/* Setup-specific description note — styled like overview paragraph */}
      {notes && (
        <p className="text-white/50 text-sm leading-relaxed mb-4">{notes}</p>
      )}

      {/* 3-tab mount selector */}
      <div className="flex gap-1 bg-[#111] border border-white/8 rounded-xl p-1 mb-4">
        {MOUNT_OPTIONS.map((opt) => {
          const isActive = normSelected === opt.id;
          return (
            <button
              key={opt.id}
              onClick={() => handleSelect(opt.id)}
              className="flex-1 py-2 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={isActive
                ? { backgroundColor: color, color: "#fff" }
                : { color: "rgba(255,255,255,0.4)" }
              }
            >
              {opt.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Active mount description */}
      <div
        className="rounded-xl p-4 mb-6 border"
        style={{ backgroundColor: `${color}08`, borderColor: `${color}20` }}
      >
        <div className="flex items-start gap-3 mb-2">
          <div className="flex flex-col gap-1 flex-shrink-0">
            <div className="flex items-center gap-1.5">
              <i className="ri-temp-hot-line text-xs text-[var(--color-warning)]" />
              <span className="text-[10px] text-white/40 uppercase tracking-wider">Panel Temp</span>
              <span className="text-[10px] font-bold text-[var(--color-warning)]/70">{activeMountOption.tempRange}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <i className="ri-arrow-up-down-line text-xs text-white/30" />
              <span className="text-[10px] text-white/40 uppercase tracking-wider">Gap</span>
              <span className="text-[10px] font-bold text-white/60">{activeMountOption.clearance}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <i className="ri-percent-line text-xs text-[var(--color-danger)]" />
              <span className="text-[10px] text-white/40 uppercase tracking-wider">Efficiency Loss</span>
              <span className="text-[10px] font-bold text-[color-mix(in_srgb,var(--color-danger)_70%,transparent)]">{activeMountOption.efficiencyLoss}</span>
            </div>
          </div>
        </div>
        <p className="text-xs text-white/55 leading-relaxed mb-1.5">{activeMountOption.description}</p>
        <p className="text-[10px] text-white/30 leading-relaxed">
          <span className="text-white/20">e.g. </span>{activeMountOption.examples}
        </p>
      </div>

      {/* Roof direction — only for fixed setups */}
      {isFixed && (
        <div className="mb-6">
          <RoofDirectionDial
            value={roofDirection}
            onChange={onRoofDirectionChange}
            color={color}
            lat={lat}
          />
        </div>
      )}

      {/* Shade Risk */}
      <div className="mb-6">
        <ShadeRiskSelector
          value={shadeRisk}
          onChange={onShadeRiskChange}
          color={color}
        />
      </div>

    </div>
  );
}
