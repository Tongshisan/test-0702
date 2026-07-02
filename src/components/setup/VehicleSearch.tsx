import { useState, useRef, useEffect, useCallback } from "react";

// ─────────────────────────────────────────────────────────────────────────────
// DATA
// ─────────────────────────────────────────────────────────────────────────────

const VAN_MAKES = [
  "Mercedes-Benz", "Ford", "Volkswagen", "Fiat", "Renault", "Peugeot",
  "Citroën", "Vauxhall / Opel", "Toyota", "Nissan", "Iveco", "RAM",
  "Dodge", "Chevrolet", "GMC", "Sprinter", "Hyundai", "Kia",
];

const VAN_MODELS: Record<string, string[]> = {
  "Mercedes-Benz": ["Sprinter 313", "Sprinter 316", "Sprinter 319", "Vito", "Viano", "V-Class", "Citan"],
  "Ford": ["Transit", "Transit Custom", "Transit Connect", "Transit Courier", "E-Transit"],
  "Volkswagen": ["Transporter T5", "Transporter T6", "Transporter T6.1", "Crafter", "Caddy", "Multivan"],
  "Fiat": ["Ducato", "Scudo", "Doblo", "Talento"],
  "Renault": ["Master", "Trafic", "Kangoo", "Express"],
  "Peugeot": ["Boxer", "Expert", "Partner", "Rifter"],
  "Citroën": ["Relay", "Dispatch", "Berlingo", "SpaceTourer"],
  "Vauxhall / Opel": ["Movano", "Vivaro", "Combo"],
  "Toyota": ["HiAce", "Proace", "Proace City"],
  "Nissan": ["NV400", "NV300", "NV200", "Primastar"],
  "Iveco": ["Daily 35S", "Daily 50C", "Daily 70C"],
  "RAM": ["ProMaster 1500", "ProMaster 2500", "ProMaster 3500", "ProMaster City"],
  "Dodge": ["Grand Caravan", "Caravan"],
  "Chevrolet": ["Express 1500", "Express 2500", "Express 3500", "City Express"],
  "GMC": ["Savana 1500", "Savana 2500", "Savana 3500"],
  "Sprinter": ["144 Standard", "144 High Roof", "170 Extended", "170 High Roof Extended"],
  "Hyundai": ["iLoad", "Staria", "H350"],
  "Kia": ["Carnival", "K2500"],
};

const RV_MAKES = [
  "Winnebago", "Thor Motor Coach", "Forest River", "Coachmen", "Jayco",
  "Airstream", "Tiffin", "Newmar", "Fleetwood", "Entegra Coach",
  "Roadtrek", "Pleasure-Way", "Leisure Travel Vans", "Hymer", "Bürstner",
  "Dethleffs", "Knaus", "Hobby", "Carado", "Adria",
];

const RV_MODELS: Record<string, string[]> = {
  "Winnebago": ["Revel", "Travato", "Boldt", "View", "Navion", "Intent", "Forza", "Horizon"],
  "Thor Motor Coach": ["Sequence", "Compass", "Gemini", "Axis", "Vegas", "Miramar", "Palazzo"],
  "Forest River": ["Sunseeker", "Forester", "Georgetown", "Berkshire", "Dynamax"],
  "Coachmen": ["Prism", "Galleria", "Beyond", "Freelander", "Leprechaun"],
  "Jayco": ["Redhawk", "Greyhawk", "Alante", "Precept", "Embark"],
  "Airstream": ["Interstate 19", "Interstate 24GT", "Atlas", "Classic", "Flying Cloud"],
  "Tiffin": ["Wayfarer", "Allegro", "Phaeton", "Zephyr"],
  "Newmar": ["Bay Star", "Dutch Star", "King Aire", "Mountain Aire"],
  "Fleetwood": ["Flair", "Bounder", "Discovery", "Pace Arrow"],
  "Entegra Coach": ["Odyssey", "Vision", "Aspire", "Anthem"],
  "Roadtrek": ["CS Adventurous", "Zion", "Simplicity"],
  "Pleasure-Way": ["Plateau", "Tofino", "Ontour"],
  "Leisure Travel Vans": ["Unity", "Wonder", "Free"],
  "Hymer": ["B-Class", "ML-T", "Grand Canyon", "Exsis"],
  "Bürstner": ["Lyseo", "Ixeo", "Lyseo TD"],
  "Dethleffs": ["Esprit", "Globebus", "Trend"],
  "Knaus": ["Van TI", "Boxstar", "Sky TI"],
  "Hobby": ["Optima", "Vantana", "De Luxe"],
  "Carado": ["T Series", "V Series", "A Series"],
  "Adria": ["Twin", "Coral", "Matrix"],
};

const UTE_MAKES = [
  "Toyota", "Ford", "Mitsubishi", "Isuzu", "Mazda", "Nissan", "Holden",
  "Volkswagen", "Mercedes-Benz", "RAM", "Chevrolet", "GMC", "Dodge",
  "Jeep", "Ranger Rover", "LDV", "GWM", "BYD",
];

const UTE_MODELS: Record<string, string[]> = {
  "Toyota": ["HiLux SR", "HiLux SR5", "HiLux Rogue", "HiLux WorkMate", "HiLux 4x4 Extra Cab", "HiLux 4x4 Double Cab", "LandCruiser 70 Series Cab Chassis"],
  "Ford": ["Ranger XL", "Ranger XLS", "Ranger XLT", "Ranger Wildtrak", "Ranger Raptor", "Ranger Sport", "F-150", "F-250 Super Duty", "F-350 Super Duty"],
  "Mitsubishi": ["Triton GLX", "Triton GLX+", "Triton GLS", "Triton GSR", "Triton Blackline"],
  "Isuzu": ["D-Max SX", "D-Max LS-M", "D-Max LS-U", "D-Max X-Terrain", "D-Max 4x4 Space Cab", "D-Max 4x4 Crew Cab"],
  "Mazda": ["BT-50 XT", "BT-50 XTR", "BT-50 SP", "BT-50 Thunder"],
  "Nissan": ["Navara SL", "Navara ST", "Navara ST-X", "Navara Pro-4X", "Navara N-TREK"],
  "Holden": ["Colorado LT", "Colorado LTZ", "Colorado Z71", "Colorado Storm"],
  "Volkswagen": ["Amarok TDI400", "Amarok TDI550", "Amarok TDI580", "Amarok V6 Ultimate"],
  "Mercedes-Benz": ["X-Class Pure", "X-Class Progressive", "X-Class Power"],
  "RAM": ["1500 Classic", "1500 Laramie", "1500 TRX", "2500 Power Wagon", "3500 Laramie"],
  "Chevrolet": ["Colorado WT", "Colorado LT", "Colorado Z71", "Colorado ZR2", "Silverado 1500", "Silverado 2500HD"],
  "GMC": ["Canyon SL", "Canyon SLE", "Canyon AT4", "Sierra 1500", "Sierra 2500HD"],
  "Dodge": ["Ram 1500 Classic", "Ram 1500 Laramie", "Ram 2500 Power Wagon"],
  "Jeep": ["Gladiator Sport", "Gladiator Overland", "Gladiator Rubicon"],
  "LDV": ["T60 Pro", "T60 Max", "T60 Luxe"],
  "GWM": ["Ute Cannon", "Ute Cannon-L", "Ute Cannon-X"],
  "BYD": ["Shark 6"],
};

const BOAT_MAKES = [
  "Beneteau", "Jeanneau", "Catalina", "Hunter", "Lagoon", "Leopard",
  "Bavaria", "Hanse", "Dufour", "Hallberg-Rassy", "Oyster", "Moody",
  "Fountaine Pajot", "Leopard Catamarans", "Sunseeker",
  "Princess", "Azimut", "Riviera", "Maritimo", "Hatteras", "Viking",
  "Nordhavn", "Selene", "Krogen", "Custom / Homebuilt",
];

const BOAT_MODELS: Record<string, string[]> = {
  "Beneteau": ["Oceanis 30.1", "Oceanis 35.1", "Oceanis 40.1", "Oceanis 46.1", "Oceanis 51.1", "First 27", "First 36"],
  "Jeanneau": ["Sun Odyssey 319", "Sun Odyssey 349", "Sun Odyssey 380", "Sun Odyssey 410", "Sun Odyssey 440", "Sun Odyssey 490"],
  "Catalina": ["Catalina 275", "Catalina 315", "Catalina 355", "Catalina 385", "Catalina 425", "Catalina 445"],
  "Hunter": ["Hunter 33", "Hunter 36", "Hunter 40", "Hunter 45", "Hunter 50"],
  "Lagoon": ["Lagoon 380", "Lagoon 400", "Lagoon 42", "Lagoon 450", "Lagoon 50", "Lagoon 55"],
  "Leopard": ["Leopard 40", "Leopard 42", "Leopard 45", "Leopard 50", "Leopard 58"],
  "Bavaria": ["Bavaria C34", "Bavaria C38", "Bavaria C42", "Bavaria C46", "Bavaria C50"],
  "Hanse": ["Hanse 315", "Hanse 348", "Hanse 388", "Hanse 418", "Hanse 458", "Hanse 508"],
  "Dufour": ["Dufour 360", "Dufour 390", "Dufour 430", "Dufour 470", "Dufour 530"],
  "Hallberg-Rassy": ["HR 31", "HR 340", "HR 37", "HR 40", "HR 44", "HR 48"],
  "Oyster": ["Oyster 475", "Oyster 495", "Oyster 565", "Oyster 595", "Oyster 675"],
  "Fountaine Pajot": ["Lucia 40", "Elba 45", "Astrea 42", "Isla 40", "Tanna 47"],
  "Sunseeker": ["Predator 55", "Manhattan 65", "Yacht 75", "Predator 74"],
  "Princess": ["Princess V40", "Princess V50", "Princess V60", "Princess Y72"],
  "Nordhavn": ["Nordhavn 40", "Nordhavn 43", "Nordhavn 47", "Nordhavn 52", "Nordhavn 60"],
  "Custom / Homebuilt": ["Monohull Sailboat", "Catamaran", "Motorsailer", "Trawler", "Powerboat"],
};

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 35 }, (_, i) => String(CURRENT_YEAR - i));

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────

export interface VehicleSelection {
  make: string;
  model: string;
  year: string;
}

type SetupType = "van" | "rv" | "marine" | "ute";

interface Props {
  setupType: SetupType;
  color: string;
  onVehicleChange: (vehicle: VehicleSelection | null) => void;
  currentVehicle: VehicleSelection | null;
  /** "dark" (default) for dark-themed pages, "light" for white/light modal backgrounds */
  theme?: "dark" | "light";
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function getMakesForType(type: SetupType): string[] {
  if (type === "van") return VAN_MAKES;
  if (type === "rv") return RV_MAKES;
  if (type === "ute") return UTE_MAKES;
  return BOAT_MAKES;
}

function getModelsForMake(type: SetupType, make: string): string[] {
  const map =
    type === "van" ? VAN_MODELS :
    type === "rv" ? RV_MODELS :
    type === "ute" ? UTE_MODELS :
    BOAT_MODELS;
  return map[make] || [];
}

// ─────────────────────────────────────────────────────────────────────────────
// LIGHT AUTOCOMPLETE FIELD
// ─────────────────────────────────────────────────────────────────────────────

interface LightFieldProps {
  label: string;
  placeholder: string;
  value: string;
  options: string[];
  onChange: (val: string) => void;
  onSelect: (val: string) => void;
  disabled?: boolean;
  color: string;
  icon: string;
}

function LightField({ label, placeholder, value, options, onChange, onSelect, disabled, color, icon }: LightFieldProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const filtered = value.trim().length === 0
    ? options
    : options.filter((o) => o.toLowerCase().includes(value.toLowerCase()));

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="flex-1 min-w-0" ref={wrapperRef}>
      <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "#a0a89e" }}>
        {label}
      </label>
      <div className="relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
          <i className={`${icon} text-xs`} style={{ color: "#b0a898" }} />
        </div>
        <input
          type="text"
          value={value}
          disabled={disabled}
          placeholder={disabled ? "Select make first" : placeholder}
          onChange={(e) => { onChange(e.target.value); setOpen(true); }}
          onFocus={(e) => {
            if (!disabled) {
              setOpen(true);
              e.currentTarget.style.borderColor = color;
            }
          }}
          onBlur={(e) => { e.currentTarget.style.borderColor = "#e0dbd0"; }}
          onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
          className="w-full pl-8 pr-3 py-2.5 rounded-xl text-sm outline-none transition-all"
          style={{
            background: disabled ? "#f0ece4" : "#f8f6f1",
            border: "1px solid #e0dbd0",
            color: disabled ? "#b0a898" : "#1c2b1e",
            cursor: disabled ? "not-allowed" : "text",
            opacity: disabled ? 0.6 : 1,
          }}
        />
        {value && !disabled && (
          <button
            onClick={() => { onChange(""); onSelect(""); setOpen(false); }}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center cursor-pointer"
          >
            <i className="ri-close-line text-xs" style={{ color: "#b0a898" }} />
          </button>
        )}
        {open && filtered.length > 0 && !disabled && (
          <div
            className="absolute top-full left-0 right-0 mt-1 rounded-xl overflow-hidden z-[600] max-h-52 overflow-y-auto"
            style={{ background: "#fff", border: "1px solid #e0dbd0", boxShadow: "0 8px 24px color-mix(in srgb, #000 10%, transparent)" }}
          >
            {filtered.slice(0, 20).map((opt) => {
              const isSelected = value === opt;
              return (
                <button
                  key={opt}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelect(opt);
                    onChange(opt);
                    setOpen(false);
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm transition-colors flex items-center gap-2"
                  style={{
                    borderBottom: "1px solid #f5f2ec",
                    color: isSelected ? color : "#3a4a3c",
                    background: isSelected ? `${color}08` : "transparent",
                    fontWeight: isSelected ? 600 : 400,
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) (e.currentTarget as HTMLElement).style.background = "#f8f6f1";
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) (e.currentTarget as HTMLElement).style.background = "transparent";
                  }}
                >
                  {isSelected && <i className="ri-check-line text-xs flex-shrink-0" style={{ color }} />}
                  {opt}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// DARK AUTOCOMPLETE FIELD (original)
// ─────────────────────────────────────────────────────────────────────────────

interface DarkFieldProps {
  label: string;
  placeholder: string;
  value: string;
  options: string[];
  onChange: (val: string) => void;
  onSelect: (val: string) => void;
  disabled?: boolean;
  color: string;
  icon: string;
}

function DarkField({ label, placeholder, value, options, onChange, onSelect, disabled, color, icon }: DarkFieldProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const filtered = value.trim().length === 0
    ? options
    : options.filter((o) => o.toLowerCase().includes(value.toLowerCase()));

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="flex-1 min-w-0" ref={wrapperRef}>
      <label className="block text-[10px] font-semibold text-white/30 uppercase tracking-wider mb-1.5">{label}</label>
      <div className="relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center pointer-events-none">
          <i className={`${icon} text-white/30 text-xs`} />
        </div>
        <input
          type="text"
          value={value}
          disabled={disabled}
          placeholder={disabled ? "Select make first" : placeholder}
          onChange={(e) => { onChange(e.target.value); setOpen(true); }}
          onFocus={() => !disabled && setOpen(true)}
          onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
          className={`w-full bg-[#111] border rounded-lg pl-8 pr-3 py-2.5 text-sm text-white placeholder-white/20 focus:outline-none transition-colors ${
            disabled ? "border-white/5 opacity-40 cursor-not-allowed" : "border-white/10 focus:border-white/25 cursor-text"
          }`}
        />
        {value && !disabled && (
          <button
            onClick={() => { onChange(""); onSelect(""); setOpen(false); }}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center cursor-pointer"
          >
            <i className="ri-close-line text-white/30 text-xs" />
          </button>
        )}
        {open && filtered.length > 0 && !disabled && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-[#1e1e1e] border border-white/15 rounded-xl overflow-hidden z-50 max-h-52 overflow-y-auto">
            {filtered.slice(0, 20).map((opt) => (
              <button
                key={opt}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(opt);
                  onChange(opt);
                  setOpen(false);
                }}
                className={`w-full text-left px-4 py-2.5 text-sm transition-colors border-b border-white/5 last:border-0 flex items-center gap-2 ${
                  value === opt ? "text-white" : "text-white/60 hover:text-white hover:bg-white/5"
                }`}
                style={value === opt ? { backgroundColor: `${color}15`, color } : {}}
              >
                {value === opt && <i className="ri-check-line text-xs flex-shrink-0" style={{ color }} />}
                {opt}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

export default function VehicleSearch({ setupType, color, onVehicleChange, currentVehicle, theme = "dark" }: Props) {
  const [make, setMake] = useState(currentVehicle?.make || "");
  const [model, setModel] = useState(currentVehicle?.model || "");
  const [year, setYear] = useState(currentVehicle?.year || "");

  const makes = getMakesForType(setupType);
  const models = make ? getModelsForMake(setupType, make) : [];

  const typeLabel =
    setupType === "van" ? "Van" :
    setupType === "rv" ? "RV / Motorhome" :
    setupType === "ute" ? "4WD / Ute" :
    "Boat";

  const typeIcon =
    setupType === "van" ? "ri-car-line" :
    setupType === "rv" ? "ri-caravan-line" :
    setupType === "ute" ? "ri-truck-line" :
    "ri-ship-line";

  useEffect(() => {
    setMake(currentVehicle?.make || "");
    setModel(currentVehicle?.model || "");
    setYear(currentVehicle?.year || "");
  }, [currentVehicle?.make, currentVehicle?.model, currentVehicle?.year]);

  const handleMakeSelect = useCallback((val: string) => {
    setMake(val);
    setModel("");
    setYear("");
    onVehicleChange(null);
  }, [onVehicleChange]);

  const handleModelSelect = useCallback((val: string) => {
    setModel(val);
    setYear("");
    onVehicleChange(null);
  }, [onVehicleChange]);

  const handleYearSelect = useCallback((val: string) => {
    setYear(val);
    if (make && model && val) {
      onVehicleChange({ make, model, year: val });
    }
  }, [make, model, onVehicleChange]);

  useEffect(() => {
    if (make && model && year) {
      onVehicleChange({ make, model, year });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isComplete = !!(make && model && year);

  // ── LIGHT THEME ────────────────────────────────────────────────────────────
  if (theme === "light") {
    return (
      <div
        className="rounded-xl p-4"
        style={{ background: "#faf8f4", border: `1.5px solid ${color}25` }}
      >
        {/* Header row */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <div
              className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: `${color}15` }}
            >
              <i className={`${typeIcon} text-sm`} style={{ color }} />
            </div>
            <div>
              <p className="text-xs font-bold leading-tight" style={{ color: "#1c2b1e" }}>
                Your {typeLabel}
              </p>
              <p className="text-[10px] leading-tight" style={{ color: "#a0a89e" }}>
                Select your make, model and year
              </p>
            </div>
          </div>
          {isComplete && (
            <span
              className="flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full flex-shrink-0"
              style={{ background: `${color}12`, color, border: `1px solid ${color}25` }}
            >
              <i className="ri-check-line text-[9px]" />
              {make} {model} {year}
            </span>
          )}
        </div>

        {/* Three autocomplete fields */}
        <div className="flex flex-col sm:flex-row gap-2">
          <LightField
            label="Make"
            placeholder={`Search ${typeLabel} makes...`}
            value={make}
            options={makes}
            onChange={setMake}
            onSelect={handleMakeSelect}
            color={color}
            icon="ri-building-line"
          />
          <LightField
            label="Model"
            placeholder="Select model"
            value={model}
            options={models}
            onChange={setModel}
            onSelect={handleModelSelect}
            disabled={!make}
            color={color}
            icon="ri-car-line"
          />
          <LightField
            label="Year"
            placeholder="Year"
            value={year}
            options={YEARS}
            onChange={setYear}
            onSelect={handleYearSelect}
            disabled={!model}
            color={color}
            icon="ri-calendar-line"
          />
        </div>

        {isComplete && (
          <button
            onClick={() => { setMake(""); setModel(""); setYear(""); onVehicleChange(null); }}
            className="mt-2.5 flex items-center gap-1 text-[10px] cursor-pointer transition-colors"
            style={{ color: "#b0a898" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#7a8a7c"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#b0a898"; }}
          >
            <i className="ri-close-line text-[10px]" />
            Clear selection
          </button>
        )}
      </div>
    );
  }

  // ── DARK THEME (original) ──────────────────────────────────────────────────
  return (
    <div className="bg-[#1a1a1a] border border-white/10 rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${color}20` }}>
            <i className={`${typeIcon} text-sm`} style={{ color }} />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Your {typeLabel}</h3>
            <p className="text-xs text-white/35">Select your make, model and year</p>
          </div>
        </div>
        {isComplete && (
          <div
            className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border"
            style={{ backgroundColor: `${color}15`, borderColor: `${color}30`, color }}
          >
            <i className="ri-check-line text-xs" />
            {make} {model} {year}
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <DarkField
          label="Make"
          placeholder={`Search ${typeLabel} makes...`}
          value={make}
          options={makes}
          onChange={setMake}
          onSelect={handleMakeSelect}
          color={color}
          icon="ri-building-line"
        />
        <DarkField
          label="Model"
          placeholder="Search models..."
          value={model}
          options={models}
          onChange={setModel}
          onSelect={handleModelSelect}
          disabled={!make}
          color={color}
          icon="ri-car-line"
        />
        <DarkField
          label="Year"
          placeholder="Year..."
          value={year}
          options={YEARS}
          onChange={setYear}
          onSelect={handleYearSelect}
          disabled={!model}
          color={color}
          icon="ri-calendar-line"
        />
      </div>

      {isComplete && (
        <div className="mt-3 flex items-center gap-2">
          <button
            onClick={() => { setMake(""); setModel(""); setYear(""); onVehicleChange(null); }}
            className="flex items-center gap-1.5 text-xs text-white/30 hover:text-white/60 cursor-pointer transition-colors"
          >
            <i className="ri-close-line text-xs" />
            Clear selection
          </button>
        </div>
      )}
    </div>
  );
}
