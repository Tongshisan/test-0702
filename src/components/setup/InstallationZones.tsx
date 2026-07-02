import { useState, useEffect } from "react";
import { ShadeRiskLevel } from "@/components/setup/ShadeRiskSelector";
import { SetupId } from "@/components/setup/data";

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────

export interface InstallationZone {
  id: string;
  name: string;
  customName?: string;
  widthM: number;
  lengthM: number;
  mountType: "elevated" | "bracket" | "flush-bonded";
  tilt: number;
  roofDirection: number;
  shadeRisk: ShadeRiskLevel;
  /** Panel product IDs assigned to this zone — populated by the panel wizard */
  panelIds?: string[];
}

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const IMPERIAL_COUNTRIES = new Set(["US", "LR", "MM"]);

// ─────────────────────────────────────────────────────────────────────────────
// VEHICLE ROOF AREA DATABASE
// Usable area only — conservative estimates accounting for typical obstructions
// (roof fans, vents, AC units, aerials, gutters). NOT gross roof area.
// ─────────────────────────────────────────────────────────────────────────────

interface VehicleRoofData {
  makes: string[];
  models?: string[];
  usableWidthM: number;
  usableLengthM: number;
  note?: string;
}

const VEHICLE_ROOF_DB: VehicleRoofData[] = [
  // ── Mercedes-Benz Sprinter ──
  { makes: ["Mercedes-Benz"], models: ["Sprinter 313", "Sprinter 315", "Sprinter 316", "Sprinter 319"], usableWidthM: 1.85, usableLengthM: 3.2, note: "Standard wheelbase — deduct for roof fan/vent if fitted" },
  // ── Ford Transit ──
  { makes: ["Ford"], models: ["Transit"], usableWidthM: 1.75, usableLengthM: 3.0, note: "MWB estimate — LWB adds ~0.6m length" },
  { makes: ["Ford"], models: ["Transit Custom"], usableWidthM: 1.75, usableLengthM: 2.4, note: "SWB — deduct for roof fan if fitted" },
  // ── VW Transporter ──
  { makes: ["Volkswagen"], models: ["Transporter T5", "Transporter T6", "Transporter T6.1"], usableWidthM: 1.7, usableLengthM: 2.2, note: "SWB estimate — LWB adds ~0.5m" },
  { makes: ["Volkswagen"], models: ["Crafter"], usableWidthM: 1.85, usableLengthM: 3.0, note: "MWB estimate" },
  // ── Fiat Ducato / Peugeot Boxer / Citroën Relay ──
  { makes: ["Fiat"], models: ["Ducato"], usableWidthM: 1.85, usableLengthM: 3.0, note: "L2H2 estimate — deduct for roof fan" },
  { makes: ["Peugeot"], models: ["Boxer"], usableWidthM: 1.85, usableLengthM: 3.0, note: "L2H2 estimate" },
  { makes: ["Citroën"], models: ["Relay"], usableWidthM: 1.85, usableLengthM: 3.0, note: "L2H2 estimate" },
  // ── Renault Master ──
  { makes: ["Renault"], models: ["Master"], usableWidthM: 1.85, usableLengthM: 3.0, note: "L2H2 estimate" },
  // ── Toyota HiAce ──
  { makes: ["Toyota"], models: ["HiAce"], usableWidthM: 1.7, usableLengthM: 2.8, note: "LWB estimate — deduct for roof fan" },
  // ── Sprinter (standalone brand) ──
  { makes: ["Sprinter"], models: ["144 Standard", "144 High Roof"], usableWidthM: 1.85, usableLengthM: 3.2, note: "144\" wheelbase" },
  { makes: ["Sprinter"], models: ["170 Extended", "170 High Roof Extended"], usableWidthM: 1.85, usableLengthM: 4.0, note: "170\" extended wheelbase — more roof space" },
  // ── Toyota HiLux ──
  { makes: ["Toyota"], models: ["HiLux SR", "HiLux SR5", "HiLux Rogue", "HiLux WorkMate", "HiLux 4x4 Double Cab"], usableWidthM: 1.5, usableLengthM: 1.4, note: "Canopy/tray area — varies by canopy fitted" },
  { makes: ["Toyota"], models: ["HiLux 4x4 Extra Cab"], usableWidthM: 1.5, usableLengthM: 1.6, note: "Extra cab tray — larger tray area" },
  // ── Ford Ranger ──
  { makes: ["Ford"], models: ["Ranger XL", "Ranger XLS", "Ranger XLT", "Ranger Wildtrak", "Ranger Raptor", "Ranger Sport"], usableWidthM: 1.5, usableLengthM: 1.5, note: "Canopy/tray area estimate" },
  // ── Isuzu D-Max ──
  { makes: ["Isuzu"], models: ["D-Max SX", "D-Max LS-M", "D-Max LS-U", "D-Max X-Terrain", "D-Max 4x4 Crew Cab"], usableWidthM: 1.5, usableLengthM: 1.5, note: "Canopy/tray area estimate" },
  // ── Mitsubishi Triton ──
  { makes: ["Mitsubishi"], models: ["Triton GLX", "Triton GLX+", "Triton GLS", "Triton GSR", "Triton Blackline"], usableWidthM: 1.5, usableLengthM: 1.4, note: "Canopy/tray area estimate" },
  // ── Nissan Navara ──
  { makes: ["Nissan"], models: ["Navara SL", "Navara ST", "Navara ST-X", "Navara Pro-4X", "Navara N-TREK"], usableWidthM: 1.5, usableLengthM: 1.5, note: "Canopy/tray area estimate" },
  // ── RAM / Chevrolet / GMC trucks ──
  { makes: ["RAM"], models: ["1500 Classic", "1500 Laramie", "1500 TRX", "ProMaster 1500", "ProMaster 2500", "ProMaster 3500"], usableWidthM: 1.6, usableLengthM: 1.7, note: "Truck bed / van roof estimate" },
  { makes: ["Chevrolet"], models: ["Colorado WT", "Colorado LT", "Colorado Z71", "Colorado ZR2"], usableWidthM: 1.5, usableLengthM: 1.5, note: "Truck bed estimate" },
  { makes: ["GMC"], models: ["Canyon SL", "Canyon SLE", "Canyon AT4"], usableWidthM: 1.5, usableLengthM: 1.5, note: "Truck bed estimate" },
  // ── RV / Motorhome class defaults ──
  { makes: ["Winnebago", "Thor Motor Coach", "Forest River", "Coachmen", "Jayco", "Fleetwood", "Entegra Coach", "Tiffin", "Newmar"], usableWidthM: 2.2, usableLengthM: 4.5, note: "Class A/C motorhome — deduct for AC unit, vents, and skylights" },
  { makes: ["Airstream"], models: ["Interstate 19"], usableWidthM: 1.8, usableLengthM: 2.5, note: "Airstream Interstate — curved roof, usable area reduced" },
  { makes: ["Airstream"], models: ["Interstate 24GT", "Atlas"], usableWidthM: 1.8, usableLengthM: 3.0, note: "Airstream — curved roof, usable area reduced" },
  { makes: ["Roadtrek", "Pleasure-Way", "Leisure Travel Vans"], usableWidthM: 1.85, usableLengthM: 3.2, note: "Sprinter-based Class B — deduct for roof fan/AC" },
  { makes: ["Hymer", "Bürstner", "Dethleffs", "Knaus", "Hobby", "Carado", "Adria"], usableWidthM: 2.0, usableLengthM: 3.5, note: "European motorhome — deduct for roof vents and AC" },
];

// ─────────────────────────────────────────────────────────────────────────────
// ROOF LOOKUP
// ─────────────────────────────────────────────────────────────────────────────

function lookupRoofArea(
  setupId: SetupId,
  make: string,
  model: string
): { widthM: number; lengthM: number; note?: string } | null {
  if (!make) return null;

  // Try model-specific match first
  const modelMatch = VEHICLE_ROOF_DB.find(
    (entry) =>
      entry.makes.some((m) => m.toLowerCase() === make.toLowerCase()) &&
      entry.models?.some((mod) => mod.toLowerCase() === model?.toLowerCase())
  );
  if (modelMatch) {
    return { widthM: modelMatch.usableWidthM, lengthM: modelMatch.usableLengthM, note: modelMatch.note };
  }

  // Try make-only match (no models array = applies to all models of that make)
  const makeMatch = VEHICLE_ROOF_DB.find(
    (entry) =>
      entry.makes.some((m) => m.toLowerCase() === make.toLowerCase()) &&
      !entry.models
  );
  if (makeMatch) {
    return { widthM: makeMatch.usableWidthM, lengthM: makeMatch.usableLengthM, note: makeMatch.note };
  }

  // Class-level fallback
  if (setupId === "rv") return { widthM: 2.0, lengthM: 3.5, note: "Typical motorhome estimate — deduct for AC, vents, skylights" };
  if (setupId === "van") return { widthM: 1.8, lengthM: 2.8, note: "Typical van estimate — deduct for roof fan/vent if fitted" };
  if (setupId === "ute") return { widthM: 1.5, lengthM: 1.5, note: "Typical canopy/tray estimate" };

  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// ZONE PRESETS
// ─────────────────────────────────────────────────────────────────────────────

// Setups where roof is typically flat (campers/RVs) — default 0° tilt, low shade
const FLAT_ROOF_SETUPS: SetupId[] = ["rv", "van"];

const ZONE_PRESETS: {
  id: string;
  label: string;
  icon: string;
  setupTypes: SetupId[];
  defaultMount: "elevated" | "bracket" | "flush-bonded";
  defaultTilt: (setupId: SetupId) => number;
  defaultShade: (setupId: SetupId) => ShadeRiskLevel;
  typicalWidth: number;
  typicalLength: number;
  desc: string;
}[] = [
  {
    id: "main-roof",
    label: "Main Roof",
    icon: "ri-home-3-line",
    setupTypes: ["van", "rv", "cabin", "shed", "ute", "marine"],
    defaultMount: "bracket",
    defaultTilt: (s) => FLAT_ROOF_SETUPS.includes(s) ? 0 : 5,
    defaultShade: (s) => FLAT_ROOF_SETUPS.includes(s) ? "low" : "medium",
    typicalWidth: 1.5,
    typicalLength: 2.0,
    desc: "Primary roof area — most common zone",
  },
  {
    id: "tray-rack",
    label: "Tray / Rack",
    icon: "ri-truck-line",
    setupTypes: ["ute"],
    defaultMount: "elevated",
    defaultTilt: () => 5,
    defaultShade: () => "low",
    typicalWidth: 1.2,
    typicalLength: 1.8,
    desc: "Tray rack or canopy roof",
  },
  {
    id: "portable",
    label: "Portable / Blanket",
    icon: "ri-flashlight-line",
    setupTypes: ["van", "rv", "ute", "marine", "cabin", "shed"],
    defaultMount: "elevated",
    defaultTilt: () => 30,
    defaultShade: () => "none",
    typicalWidth: 0.9,
    typicalLength: 1.4,
    desc: "Foldable or portable panel — deployed at camp",
  },
  {
    id: "ground-array",
    label: "Ground Array",
    icon: "ri-layout-grid-line",
    setupTypes: ["cabin", "shed"],
    defaultMount: "elevated",
    defaultTilt: () => 35,
    defaultShade: () => "low",
    typicalWidth: 1.0,
    typicalLength: 1.7,
    desc: "Ground-mounted fixed or tracking array",
  },
  {
    id: "bimini",
    label: "Bimini",
    icon: "ri-ship-line",
    setupTypes: ["marine"],
    defaultMount: "flush-bonded",
    defaultTilt: () => 5,
    defaultShade: () => "high",
    typicalWidth: 1.8,
    typicalLength: 2.0,
    desc: "Bimini top — flexible or semi-rigid panels",
  },
  {
    id: "stern-arch",
    label: "Stern Arch",
    icon: "ri-anchor-line",
    setupTypes: ["marine"],
    defaultMount: "bracket",
    defaultTilt: () => 15,
    defaultShade: () => "medium",
    typicalWidth: 1.0,
    typicalLength: 1.6,
    desc: "Stern arch or davit-mounted panels",
  },
  {
    id: "awning",
    label: "Awning",
    icon: "ri-sun-line",
    setupTypes: ["rv", "van"],
    defaultMount: "elevated",
    defaultTilt: () => 20,
    defaultShade: () => "low",
    typicalWidth: 1.0,
    typicalLength: 1.6,
    desc: "Awning-mounted portable or semi-rigid",
  },
  {
    id: "custom",
    label: "Custom Zone",
    icon: "ri-add-circle-line",
    setupTypes: ["van", "rv", "cabin", "marine", "shed", "ute"],
    defaultMount: "bracket",
    defaultTilt: () => 15,
    defaultShade: () => "low",
    typicalWidth: 1.0,
    typicalLength: 1.5,
    desc: "Custom installation zone",
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// MOUNT OPTIONS — with descriptions
// ─────────────────────────────────────────────────────────────────────────────

const MOUNT_OPTIONS: {
  id: "elevated" | "bracket" | "flush-bonded";
  label: string;
  icon: string;
  tempRange: string;
  effLoss: string;
  desc: string;
}[] = [
  {
    id: "elevated",
    label: "Elevated",
    icon: "ri-arrow-up-line",
    tempRange: "45–60°C",
    effLoss: "8–14%",
    desc: "Panels raised 50–100mm above the roof surface on legs or standoffs. Air flows underneath, keeping panels cooler and improving efficiency. Best for portable setups and tray racks.",
  },
  {
    id: "bracket",
    label: "Bracket",
    icon: "ri-layout-top-line",
    tempRange: "55–70°C",
    effLoss: "12–18%",
    desc: "Panels mounted on fixed brackets with minimal air gap. Common on van and RV roofs. Slightly warmer than elevated but more aerodynamic and secure at highway speeds.",
  },
  {
    id: "flush-bonded",
    label: "Flush / Bonded",
    icon: "ri-subtract-line",
    tempRange: "65–80°C",
    effLoss: "15–25%",
    desc: "Panels bonded directly to the roof surface with no air gap. Lowest profile and most aerodynamic — common on flexible panels. Runs significantly hotter, reducing output especially in summer.",
  },
];

const SHADE_OPTIONS: { id: ShadeRiskLevel; label: string; icon: string; color: string }[] = [
  { id: "none", label: "No Shade", icon: "ri-sun-fill", color: "#f97316" },
  { id: "low", label: "Low", icon: "ri-sun-line", color: "#eab308" },
  { id: "medium", label: "Medium", icon: "ri-cloud-line", color: "#22c55e" },
  { id: "high", label: "High", icon: "ri-cloud-fill", color: "#38bdf8" },
];

const TYPICAL_PANEL_W = 1.134;
const TYPICAL_PANEL_L = 1.762;
const TYPICAL_PANEL_WATTS = 400;

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function areaM2(zone: InstallationZone): number {
  return zone.widthM * zone.lengthM;
}

function maxWatts(zone: InstallationZone): number {
  const area = areaM2(zone);
  const panelArea = TYPICAL_PANEL_W * TYPICAL_PANEL_L;
  const panels = Math.floor(area / panelArea);
  return panels * TYPICAL_PANEL_WATTS;
}

function formatArea(m2: number, imperial: boolean): string {
  if (imperial) {
    const ft2 = m2 * 10.7639;
    return `${ft2.toFixed(1)} ft²`;
  }
  return `${m2.toFixed(2)} m²`;
}

function mToFt(m: number): number {
  return parseFloat((m * 3.28084).toFixed(2));
}

function ftToM(ft: number): number {
  return parseFloat((ft / 3.28084).toFixed(3));
}

function getOptimalDirection(lat: number | null): number {
  if (lat === null) return 0;
  return lat < 0 ? 0 : 180;
}

// ─────────────────────────────────────────────────────────────────────────────
// ZONE MODAL
// ─────────────────────────────────────────────────────────────────────────────

interface ZoneModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (zone: InstallationZone) => void;
  editingZone: InstallationZone | null;
  setupId: SetupId;
  color: string;
  imperial: boolean;
  lat: number | null;
  isFixed: boolean;
  vehicleMake?: string;
  vehicleModel?: string;
}

function ZoneModal({
  isOpen, onClose, onSave, editingZone, setupId, color, imperial, lat, isFixed,
  vehicleMake, vehicleModel,
}: ZoneModalProps) {
  const [step, setStep] = useState<1 | 2>(editingZone ? 2 : 1);
  const [selectedPreset, setSelectedPreset] = useState<string>(editingZone?.name ?? "");
  const [customName, setCustomName] = useState(editingZone?.customName ?? "");
  const [widthVal, setWidthVal] = useState<string>("");
  const [lengthVal, setLengthVal] = useState<string>("");
  const [mountType, setMountType] = useState<"elevated" | "bracket" | "flush-bonded">(editingZone?.mountType ?? "bracket");
  const [tilt, setTilt] = useState(editingZone?.tilt ?? 15);
  const [roofDirection, setRoofDirection] = useState(editingZone?.roofDirection ?? getOptimalDirection(lat));
  const [shadeRisk, setShadeRisk] = useState<ShadeRiskLevel>(editingZone?.shadeRisk ?? "low");
  const [roofNote, setRoofNote] = useState<string | null>(null);

  const availablePresets = ZONE_PRESETS.filter((p) => p.setupTypes.includes(setupId));

  useEffect(() => {
    if (!isOpen) return;
    if (editingZone) {
      setStep(2);
      setSelectedPreset(editingZone.name);
      setCustomName(editingZone.customName ?? "");
      const w = imperial ? mToFt(editingZone.widthM) : editingZone.widthM;
      const l = imperial ? mToFt(editingZone.lengthM) : editingZone.lengthM;
      setWidthVal(String(w));
      setLengthVal(String(l));
      setMountType(editingZone.mountType);
      setTilt(editingZone.tilt);
      setRoofDirection(editingZone.roofDirection);
      setShadeRisk(editingZone.shadeRisk);
      setRoofNote(null);
    } else {
      setStep(1);
      setSelectedPreset("");
      setCustomName("");
      setWidthVal("");
      setLengthVal("");
      setMountType("bracket");
      setTilt(15);
      setRoofDirection(getOptimalDirection(lat));
      setShadeRisk("low");
      setRoofNote(null);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingZone]);

  const handlePresetSelect = (presetId: string) => {
    const preset = ZONE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPreset(preset.label);
    setMountType(preset.defaultMount);
    setTilt(preset.defaultTilt(setupId));
    setShadeRisk(preset.defaultShade(setupId));
    setRoofDirection(getOptimalDirection(lat));

    // Only auto-fill area for Main Roof — all other zones start blank
    if (presetId === "main-roof") {
      if (vehicleMake) {
        const roofData = lookupRoofArea(setupId, vehicleMake, vehicleModel ?? "");
        if (roofData) {
          const w = imperial ? mToFt(roofData.widthM) : roofData.widthM;
          const l = imperial ? mToFt(roofData.lengthM) : roofData.lengthM;
          setWidthVal(String(w));
          setLengthVal(String(l));
          setRoofNote(roofData.note ?? null);
        } else {
          // Fallback to typical for main roof if no vehicle data
          const w = imperial ? mToFt(preset.typicalWidth) : preset.typicalWidth;
          const l = imperial ? mToFt(preset.typicalLength) : preset.typicalLength;
          setWidthVal(String(w));
          setLengthVal(String(l));
          setRoofNote(null);
        }
      } else {
        // No vehicle selected — use typical main roof dimensions
        const w = imperial ? mToFt(preset.typicalWidth) : preset.typicalWidth;
        const l = imperial ? mToFt(preset.typicalLength) : preset.typicalLength;
        setWidthVal(String(w));
        setLengthVal(String(l));
        setRoofNote(null);
      }
    } else {
      // All other zone types (portable, awning, custom, tray, etc.) — start blank
      // User must measure their specific panel/area and enter manually
      setWidthVal("");
      setLengthVal("");
      setRoofNote(null);
    }

    setStep(2);
  };

  const widthM = imperial ? ftToM(parseFloat(widthVal) || 0) : (parseFloat(widthVal) || 0);
  const lengthM = imperial ? ftToM(parseFloat(lengthVal) || 0) : (parseFloat(lengthVal) || 0);
  const areaDisplay = formatArea(widthM * lengthM, imperial);
  const estWatts = Math.floor((widthM * lengthM) / (TYPICAL_PANEL_W * TYPICAL_PANEL_L)) * TYPICAL_PANEL_WATTS;
  const unit = imperial ? "ft" : "m";

  const canSave = selectedPreset && widthM > 0 && lengthM > 0;

  const handleSave = () => {
    if (!canSave) return;
    const zone: InstallationZone = {
      id: editingZone?.id ?? `zone-${Date.now()}`,
      name: selectedPreset,
      customName: selectedPreset === "Custom Zone" ? customName : undefined,
      widthM,
      lengthM,
      mountType,
      tilt,
      roofDirection,
      shadeRisk,
    };
    onSave(zone);
    onClose();
  };

  if (!isOpen) return null;

  const directionLabel = (deg: number) => {
    const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    return dirs[Math.round(deg / 45) % 8];
  };

  const selectedMountInfo = MOUNT_OPTIONS.find((o) => o.id === mountType);

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/75 backdrop-blur-sm px-4 py-6"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-[#141414] border border-white/10 rounded-2xl w-full max-w-lg flex flex-col max-h-[calc(100vh-3rem)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-white/8 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${color}20` }}>
              <i className="ri-sun-line text-sm" style={{ color }} />
            </div>
            <div>
              <h2 className="text-white font-bold text-sm">
                {editingZone ? "Edit Zone" : step === 1 ? "Choose Zone Type" : "Configure Zone"}
              </h2>
              <p className="text-white/35 text-[11px]">
                {step === 1 ? "Select the type of installation zone" : `${selectedPreset} — area, mount & shade`}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg text-white/30 hover:text-white hover:bg-white/8 transition-all cursor-pointer">
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-5 space-y-5">
          {/* Step 1: Zone type picker */}
          {step === 1 && (
            <div className="grid grid-cols-2 gap-2.5">
              {availablePresets.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => handlePresetSelect(preset.id)}
                  className="flex flex-col items-start gap-2 p-4 rounded-xl border transition-all cursor-pointer text-left hover:border-white/20 hover:bg-white/5"
                  style={{ backgroundColor: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.08)" }}
                >
                  <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${color}20` }}>
                    <i className={`${preset.icon} text-base`} style={{ color }} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">{preset.label}</p>
                    <p className="text-[10px] text-white/35 mt-0.5 leading-relaxed">{preset.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Step 2: Configure */}
          {step === 2 && (
            <>
              {/* Zone name display + back */}
              {!editingZone && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setStep(1)}
                    className="flex items-center gap-1.5 text-xs text-white/40 hover:text-white/70 transition-colors cursor-pointer"
                  >
                    <i className="ri-arrow-left-line text-xs" />
                    Back
                  </button>
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border" style={{ backgroundColor: `${color}12`, borderColor: `${color}30` }}>
                    <i className={`${ZONE_PRESETS.find((p) => p.label === selectedPreset)?.icon ?? "ri-sun-line"} text-xs`} style={{ color }} />
                    <span className="text-xs font-semibold" style={{ color }}>{selectedPreset}</span>
                  </div>
                </div>
              )}

              {/* Custom name */}
              {selectedPreset === "Custom Zone" && (
                <div>
                  <label className="block text-[10px] font-semibold text-white/40 uppercase tracking-wider mb-1.5">Zone Name</label>
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="e.g. North Roof, Shed Array..."
                    className="w-full bg-[#111] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder-white/20 focus:outline-none focus:border-white/25"
                  />
                </div>
              )}

              {/* Portable measure guide */}
              {selectedPreset === "Portable / Blanket" && (
                <div className="rounded-xl border border-white/10 overflow-hidden" style={{ backgroundColor: "rgba(255,255,255,0.02)" }}>
                  <div className="flex items-center gap-2 px-3 py-2 border-b border-white/8">
                    <i className="ri-ruler-line text-[10px]" style={{ color }} />
                    <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color }}>Common Portable Panel Sizes</p>
                  </div>
                  <div className="p-3 grid grid-cols-2 gap-2">
                    {[
                      { label: "100W Suitcase", w: 0.54, l: 0.67, desc: "2× 50W folding" },
                      { label: "120W Blanket", w: 0.55, l: 1.22, desc: "Flexible rollable" },
                      { label: "200W Folding", w: 0.54, l: 1.30, desc: "2× 100W folding" },
                      { label: "400W Rigid", w: 1.13, l: 1.76, desc: "Single full-size panel" },
                    ].map((ref) => {
                      const refW = imperial ? mToFt(ref.w) : ref.w;
                      const refL = imperial ? mToFt(ref.l) : ref.l;
                      return (
                        <button
                          key={ref.label}
                          onClick={() => { setWidthVal(String(refW)); setLengthVal(String(refL)); }}
                          className="flex flex-col items-start gap-0.5 px-2.5 py-2 rounded-lg border border-white/8 bg-white/3 hover:border-white/20 hover:bg-white/6 transition-all cursor-pointer text-left"
                        >
                          <span className="text-[11px] font-bold text-white">{ref.label}</span>
                          <span className="text-[10px] text-white/35">{ref.desc}</span>
                          <span className="text-[10px] font-mono mt-0.5" style={{ color: `${color}99` }}>
                            {refW} × {refL} {unit}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="px-3 pb-2.5 text-[9px] text-white/25 leading-relaxed">
                    Tap a reference to pre-fill — or measure your actual panel and enter manually below.
                  </p>
                </div>
              )}

              {/* Area inputs */}
              <div>
                <label className="block text-[10px] font-semibold text-white/40 uppercase tracking-wider mb-2">
                  Available Area ({unit})
                </label>

                {/* Vehicle roof pre-fill banner */}
                {roofNote && vehicleMake && (
                  <div
                    className="flex items-start gap-2 rounded-lg px-3 py-2 mb-3 border"
                    style={{ backgroundColor: `${color}10`, borderColor: `${color}25` }}
                  >
                    <i className="ri-car-line text-[10px] mt-0.5 flex-shrink-0" style={{ color }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] font-semibold leading-tight" style={{ color }}>
                        Pre-filled from {vehicleMake} {vehicleModel} data
                      </p>
                      <p className="text-[10px] text-white/40 mt-0.5 leading-relaxed">
                        {roofNote}. Measure your actual usable roof and adjust — deduct for roof fans, vents, AC units, aerials, and gutters.
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex gap-3 items-center">
                  <div className="flex-1">
                    <label className="block text-[10px] text-white/30 mb-1">Width ({unit})</label>
                    <input
                      type="number"
                      min={0.1}
                      max={imperial ? 50 : 15}
                      step={0.1}
                      value={widthVal}
                      onChange={(e) => setWidthVal(e.target.value)}
                      placeholder={`e.g. ${imperial ? "5.0" : "1.5"}`}
                      className="w-full bg-[#111] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder-white/20 focus:outline-none focus:border-white/25"
                    />
                  </div>
                  <div className="text-white/30 text-lg font-light mt-4">×</div>
                  <div className="flex-1">
                    <label className="block text-[10px] text-white/30 mb-1">Length ({unit})</label>
                    <input
                      type="number"
                      min={0.1}
                      max={imperial ? 80 : 25}
                      step={0.1}
                      value={lengthVal}
                      onChange={(e) => setLengthVal(e.target.value)}
                      placeholder={`e.g. ${imperial ? "6.5" : "2.0"}`}
                      className="w-full bg-[#111] border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder-white/20 focus:outline-none focus:border-white/25"
                    />
                  </div>
                </div>
                {widthM > 0 && lengthM > 0 && (
                  <div className="mt-2 flex items-center gap-3 flex-wrap">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-semibold" style={{ backgroundColor: `${color}10`, borderColor: `${color}25`, color }}>
                      <i className="ri-layout-grid-line text-[10px]" />
                      {areaDisplay}
                    </div>
                    {estWatts > 0 && (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-white/10 text-[10px] font-semibold text-white/50">
                        <i className="ri-flashlight-line text-[10px]" />
                        Est. max ~{estWatts}W
                      </div>
                    )}
                    {estWatts === 0 && widthM > 0 && lengthM > 0 && (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] text-[10px] font-semibold text-[color-mix(in_srgb,var(--color-warning)_70%,transparent)]">
                        <i className="ri-alert-line text-[10px]" />
                        Area too small for a standard panel
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Mount type — with descriptions */}
              <div>
                <label className="block text-[10px] font-semibold text-white/40 uppercase tracking-wider mb-2">Mount Type</label>
                <div className="flex gap-1.5 mb-2">
                  {MOUNT_OPTIONS.map((opt) => {
                    const isSelected = mountType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => setMountType(opt.id)}
                        className="flex-1 flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border transition-all cursor-pointer"
                        style={isSelected
                          ? { backgroundColor: `${color}18`, borderColor: `${color}50` }
                          : { backgroundColor: "rgba(255,255,255,0.03)", borderColor: "rgba(255,255,255,0.08)" }
                        }
                      >
                        <i className={`${opt.icon} text-sm`} style={{ color: isSelected ? color : "rgba(255,255,255,0.35)" }} />
                        <span className="text-[10px] font-semibold" style={{ color: isSelected ? color : "rgba(255,255,255,0.45)" }}>{opt.label}</span>
                        <span className="text-[9px] text-white/25">{opt.effLoss}</span>
                      </button>
                    );
                  })}
                </div>
                {/* Mount description */}
                {selectedMountInfo && (
                  <div className="flex items-start gap-2 bg-white/3 border border-white/6 rounded-lg px-3 py-2.5">
                    <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <i className={`${selectedMountInfo.icon} text-white/30 text-xs`} />
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold text-white/50 mb-0.5">
                        {selectedMountInfo.label} — panel temp {selectedMountInfo.tempRange}, efficiency loss {selectedMountInfo.effLoss}
                      </p>
                      <p className="text-[10px] text-white/30 leading-relaxed">{selectedMountInfo.desc}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Tilt */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[10px] font-semibold text-white/40 uppercase tracking-wider">Tilt Angle</label>
                  <span className="text-sm font-bold" style={{ color }}>{tilt}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={90}
                  step={1}
                  value={tilt}
                  onChange={(e) => setTilt(Number(e.target.value))}
                  className="w-full accent-current"
                  style={{ accentColor: color }}
                />
                <div className="flex justify-between text-[9px] text-white/20 mt-1">
                  <span>0° Flat</span>
                  <span>45° Optimal</span>
                  <span>90° Vertical</span>
                </div>
                {FLAT_ROOF_SETUPS.includes(setupId) && tilt === 0 && (
                  <p className="text-[10px] text-white/30 mt-1.5 flex items-center gap-1">
                    <i className="ri-information-line text-[10px]" />
                    Flat roof — typical for vans and RVs. Panels still produce well in most conditions.
                  </p>
                )}
              </div>

              {/* Roof direction — only for fixed setups */}
              {isFixed && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-[10px] font-semibold text-white/40 uppercase tracking-wider">Panel Direction</label>
                    <span className="text-sm font-bold" style={{ color }}>{roofDirection}° {directionLabel(roofDirection)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={359}
                    step={1}
                    value={roofDirection}
                    onChange={(e) => setRoofDirection(Number(e.target.value))}
                    className="w-full"
                    style={{ accentColor: color }}
                  />
                  <div className="flex justify-between text-[9px] text-white/20 mt-1">
                    <span>N (0°)</span>
                    <span>E (90°)</span>
                    <span>S (180°)</span>
                    <span>W (270°)</span>
                  </div>
                  {lat !== null && (
                    <p className="text-[10px] text-white/30 mt-1.5 flex items-center gap-1">
                      <i className="ri-compass-3-line text-[10px]" />
                      Optimal for your latitude: face {lat < 0 ? "North (0°)" : "South (180°)"}
                    </p>
                  )}
                </div>
              )}

              {/* Shade risk */}
              <div>
                <label className="block text-[10px] font-semibold text-white/40 uppercase tracking-wider mb-2">Shade Risk</label>
                <div className="flex gap-2 flex-wrap">
                  {SHADE_OPTIONS.map((opt) => {
                    const isSelected = shadeRisk === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => setShadeRisk(opt.id)}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-full border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                        style={isSelected
                          ? { backgroundColor: `${opt.color}18`, borderColor: `${opt.color}50`, color: opt.color }
                          : { backgroundColor: "rgba(255,255,255,0.04)", borderColor: "rgba(255,255,255,0.10)", color: "rgba(255,255,255,0.45)" }
                        }
                      >
                        <i className={`${opt.icon} text-xs`} />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {FLAT_ROOF_SETUPS.includes(setupId) && shadeRisk === "low" && (
                  <p className="text-[10px] text-white/30 mt-1.5 flex items-center gap-1">
                    <i className="ri-sun-line text-[10px]" />
                    Vans and RVs typically have low shade risk on the main roof.
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-4 border-t border-white/8 flex-shrink-0">
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-medium text-white/35 hover:text-white/60 transition-colors cursor-pointer whitespace-nowrap">
            Cancel
          </button>
          {step === 2 && (
            <button
              onClick={handleSave}
              disabled={!canSave}
              className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap disabled:opacity-30 disabled:cursor-not-allowed"
              style={{ backgroundColor: color }}
            >
              <i className="ri-check-line text-sm" />
              {editingZone ? "Update Zone" : "Add Zone"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  installationZones: InstallationZone[];
  onInstallationZonesChange: (zones: InstallationZone[]) => void;
  setupId: SetupId;
  color: string;
  countryCode?: string | null;
  lat: number | null;
  readOnly?: boolean;
  vehicleMake?: string;
  vehicleModel?: string;
}

export default function InstallationZones({
  installationZones: zones,
  onInstallationZonesChange: onChange,
  setupId,
  color,
  countryCode,
  lat,
  readOnly,
  vehicleMake,
  vehicleModel,
}: Props) {
  const [showModal, setShowModal] = useState(false);
  const [editingZone, setEditingZone] = useState<InstallationZone | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const imperial = IMPERIAL_COUNTRIES.has(countryCode ?? "");
  const isFixed = setupId === "cabin" || setupId === "shed";

  const totalAreaM2 = zones.reduce((sum, z) => sum + areaM2(z), 0);
  const totalMaxWatts = zones.reduce((sum, z) => sum + maxWatts(z), 0);

  const [showMultiZoneNotice, setShowMultiZoneNotice] = useState(false);

  const handleAdd = (zone: InstallationZone) => {
    if (zones.length >= 4) return;
    onChange([...zones, zone]);
  };

  const handleEdit = (zone: InstallationZone) => {
    onChange(zones.map((z) => (z.id === zone.id ? zone : z)));
  };

  const handleDelete = (id: string) => {
    onChange(zones.filter((z) => z.id !== id));
    setConfirmDeleteId(null);
  };

  const handleSave = (zone: InstallationZone) => {
    if (editingZone) {
      handleEdit(zone);
    } else {
      handleAdd(zone);
    }
    setEditingZone(null);
  };

  const openAdd = () => {
    setEditingZone(null);
    setShowModal(true);
  };

  const openEdit = (zone: InstallationZone) => {
    setEditingZone(zone);
    setShowModal(true);
  };

  const shadeColor = (risk: ShadeRiskLevel) => SHADE_OPTIONS.find((o) => o.id === risk)?.color ?? "#fff";
  const mountLabel = (mt: string) => MOUNT_OPTIONS.find((o) => o.id === mt)?.label ?? mt;

  return (
    <div className="bg-[#1a1a1a] border border-white/10 rounded-xl p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${color}20` }}>
            <i className="ri-sun-line text-sm" style={{ color }} />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Panel Installation Zones</h3>
            <p className="text-[11px] text-white/35">
              {imperial ? "Area in ft² · " : "Area in m² · "}
              Each zone has its own mount, tilt &amp; shade settings
            </p>
          </div>
        </div>
        {!readOnly && zones.length === 0 && (
          <button
            onClick={openAdd}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: `${color}15`, borderColor: `${color}35`, color }}
          >
            <i className="ri-add-line text-xs" />
            Add Zone
          </button>
        )}
        {!readOnly && zones.length >= 1 && (
          <button
            onClick={() => setShowMultiZoneNotice((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-white/10 text-white/30 bg-white/4 transition-all cursor-pointer whitespace-nowrap"
          >
            <i className="ri-add-line text-xs" />
            Add Zone
          </button>
        )}
      </div>

      {/* Empty state */}
      {zones.length === 0 && (
        <div className="border border-dashed border-white/10 rounded-xl py-8 flex flex-col items-center gap-3">
          <div className="w-12 h-12 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${color}12` }}>
            <i className="ri-sun-line text-xl" style={{ color: `${color}60` }} />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-white/40">No installation zones yet</p>
            <p className="text-[11px] text-white/25 mt-1 max-w-xs">
              Add zones to define where your panels will be installed. This helps the panel wizard calculate how many panels physically fit.
            </p>
            {vehicleMake && (
              <p className="text-[11px] mt-1.5 font-semibold" style={{ color: `${color}80` }}>
                <i className="ri-car-line text-[10px] mr-1" />
                {vehicleMake} {vehicleModel} roof area will be pre-filled for Main Roof
              </p>
            )}
          </div>
          {!readOnly && (
            <button
              onClick={openAdd}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: `${color}20`, color }}
            >
              <i className="ri-add-circle-line text-sm" />
              Add First Zone
            </button>
          )}
        </div>
      )}

      {/* Zone rows */}
      {zones.length > 0 && (
        <div className="space-y-2 mb-4">
          {zones.map((zone, idx) => {
            const area = areaM2(zone);
            const watts = maxWatts(zone);
            const sc = shadeColor(zone.shadeRisk);
            const isConfirmDelete = confirmDeleteId === zone.id;
            const displayName = zone.name === "Custom Zone" && zone.customName ? zone.customName : zone.name;
            const preset = ZONE_PRESETS.find((p) => p.label === zone.name);

            return (
              <div
                key={zone.id}
                className="flex items-center gap-3 px-4 py-3 rounded-xl border transition-all"
                style={{ backgroundColor: `${color}06`, borderColor: `${color}18` }}
              >
                <div
                  className="w-6 h-6 flex items-center justify-center rounded-full text-[10px] font-bold flex-shrink-0"
                  style={{ backgroundColor: `${color}20`, color }}
                >
                  {idx + 1}
                </div>
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${color}15` }}>
                  <i className={`${preset?.icon ?? "ri-sun-line"} text-xs`} style={{ color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{displayName}</p>
                  <div className="flex items-center gap-2 flex-wrap mt-0.5">
                    <span className="text-[10px] text-white/40">{formatArea(area, imperial)}</span>
                    <span className="text-[10px] text-white/20">·</span>
                    <span className="text-[10px] text-white/40">{mountLabel(zone.mountType)}</span>
                    <span className="text-[10px] text-white/20">·</span>
                    <span className="text-[10px] text-white/40">{zone.tilt}° tilt</span>
                    {isFixed && (
                      <>
                        <span className="text-[10px] text-white/20">·</span>
                        <span className="text-[10px] text-white/40">{zone.roofDirection}°</span>
                      </>
                    )}
                    <span className="text-[10px] text-white/20">·</span>
                    <span className="text-[10px] font-semibold" style={{ color: sc }}>
                      {SHADE_OPTIONS.find((o) => o.id === zone.shadeRisk)?.label} shade
                    </span>
                  </div>
                </div>
                {watts > 0 && (
                  <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold flex-shrink-0" style={{ backgroundColor: `${color}10`, borderColor: `${color}20`, color }}>
                    ~{watts}W
                  </div>
                )}
                {/* Panel selection — ready for panel wizard */}
                {!readOnly && (
                  <div
                    className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[10px] font-semibold flex-shrink-0 cursor-pointer transition-all"
                    style={
                      zone.panelIds && zone.panelIds.length > 0
                        ? { backgroundColor: `${color}15`, borderColor: `${color}35`, color }
                        : { backgroundColor: "rgba(255,255,255,0.03)", borderColor: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.30)" }
                    }
                    title="Panel selection — available in the component wizard"
                  >
                    <i className="ri-sun-line text-[10px]" />
                    {zone.panelIds && zone.panelIds.length > 0
                      ? `${zone.panelIds.length} panel${zone.panelIds.length > 1 ? "s" : ""}`
                      : "No panels"}
                  </div>
                )}
                {!readOnly && (
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button
                      onClick={() => openEdit(zone)}
                      className="w-7 h-7 flex items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/35 hover:text-white/70 hover:border-white/20 transition-all cursor-pointer"
                      title="Edit zone"
                    >
                      <i className="ri-pencil-line text-xs" />
                    </button>
                    <button
                      onClick={() => {
                        if (isConfirmDelete) {
                          handleDelete(zone.id);
                        } else {
                          setConfirmDeleteId(zone.id);
                          setTimeout(() => setConfirmDeleteId(null), 3000);
                        }
                      }}
                      className={`w-7 h-7 flex items-center justify-center rounded-lg border transition-all cursor-pointer ${
                        isConfirmDelete
                          ? "bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_40%,transparent)] text-[var(--color-danger)]"
                          : "bg-white/5 border-white/10 text-white/30 hover:text-[var(--color-danger)] hover:border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)]"
                      }`}
                      title={isConfirmDelete ? "Click again to confirm" : "Delete zone"}
                    >
                      <i className={`${isConfirmDelete ? "ri-alert-line" : "ri-delete-bin-line"} text-xs`} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Summary footer */}
      {zones.length > 0 && (
        <div
          className="flex items-center gap-4 flex-wrap px-4 py-3 rounded-xl border"
          style={{ backgroundColor: `${color}08`, borderColor: `${color}18` }}
        >
          <div className="flex items-center gap-2">
            <i className="ri-layout-grid-line text-xs" style={{ color }} />
            <span className="text-[11px] text-white/50">Total area:</span>
            <span className="text-[11px] font-bold text-white">{formatArea(totalAreaM2, imperial)}</span>
          </div>
          <div className="w-px h-3 bg-white/10" />
          <div className="flex items-center gap-2">
            <i className="ri-flashlight-line text-xs" style={{ color }} />
            <span className="text-[11px] text-white/50">Est. max capacity:</span>
            <span className="text-[11px] font-bold" style={{ color }}>
              {totalMaxWatts > 0 ? `~${totalMaxWatts}W` : "—"}
            </span>
          </div>
          {zones.length >= 1 && zones.length < 4 && !readOnly && (
            <>
              <div className="w-px h-3 bg-white/10" />
              <button
                onClick={() => setShowMultiZoneNotice((v) => !v)}
                className="flex items-center gap-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors text-white/25 hover:text-white/40"
              >
                <i className="ri-add-line text-[11px]" />
                Add another zone
              </button>
            </>
          )}
          {zones.length >= 4 && (
            <>
              <div className="w-px h-3 bg-white/10" />
              <span className="text-[10px] text-white/25">Max 4 zones</span>
            </>
          )}
        </div>
      )}

      {/* Multi-zone coming soon notice */}
      {showMultiZoneNotice && (
        <div className="mt-3 bg-[#1a1a1a] border border-white/12 rounded-xl overflow-hidden">
          <div className="flex items-start gap-3 px-4 py-4">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ backgroundColor: `${color}15` }}>
              <i className="ri-time-line text-sm" style={{ color }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-white">Multi-zone support is coming soon</p>
              <p className="text-[11px] text-white/45 mt-1 leading-relaxed">
                The panel wizard is currently optimised for single-zone installs — which covers the vast majority of setups. Multi-zone support (separate MPPT strings, per-zone panel selection) is under active development.
              </p>
              <p className="text-[11px] text-white/30 mt-2 leading-relaxed">
                For now, your first zone is all you need. The wizard will calculate panel fit, wiring config, and MPPT sizing from this zone.
              </p>
            </div>
            <button
              onClick={() => setShowMultiZoneNotice(false)}
              className="w-6 h-6 flex items-center justify-center rounded-lg text-white/25 hover:text-white/60 transition-colors cursor-pointer flex-shrink-0"
            >
              <i className="ri-close-line text-xs" />
            </button>
          </div>
        </div>
      )}

      {/* Note */}
      <div className="mt-3 flex items-start gap-2 bg-white/3 border border-white/6 rounded-lg px-3 py-2.5">
        <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
          <i className="ri-information-line text-white/30 text-xs" />
        </div>
        <p className="text-[10px] text-white/35 leading-relaxed">
          Estimated max capacity uses a standard 400W panel ({(TYPICAL_PANEL_W * TYPICAL_PANEL_L).toFixed(2)}m² / {(mToFt(TYPICAL_PANEL_W) * mToFt(TYPICAL_PANEL_L)).toFixed(1)} ft²) as a reference. Panels will be assigned to zones in the component wizard — each zone tracks its own panel selection.
          {imperial && " Dimensions entered in feet are converted to metric internally."}
        </p>
      </div>

      {/* Modal */}
      <ZoneModal
        isOpen={showModal}
        onClose={() => { setShowModal(false); setEditingZone(null); }}
        onSave={handleSave}
        editingZone={editingZone}
        setupId={setupId}
        color={color}
        imperial={imperial}
        lat={lat}
        isFixed={isFixed}
        vehicleMake={vehicleMake}
        vehicleModel={vehicleModel}
      />
    </div>
  );
}
