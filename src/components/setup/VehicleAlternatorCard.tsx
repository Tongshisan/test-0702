import { useState, useEffect, useRef, useCallback } from "react";
import type { AlternatorDetails, AlternatorType, EngineType } from "@/pages/rig-hub/loads/data";

// ─────────────────────────────────────────────────────────────────────────────
// VEHICLE DATA
// ─────────────────────────────────────────────────────────────────────────────

const VAN_MAKES = [
  "Mercedes-Benz", "Ford", "Volkswagen", "Fiat", "Renault", "Peugeot",
  "Citroën", "Vauxhall / Opel", "Toyota", "Nissan", "Iveco", "RAM",
  "Dodge", "Chevrolet", "GMC", "Sprinter", "Hyundai", "Kia",
];

const VAN_MODELS: Record<string, string[]> = {
  "Mercedes-Benz": ["Sprinter 313", "Sprinter 315", "Sprinter 316", "Sprinter 319", "Vito", "Viano", "V-Class", "Citan"],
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
  "Jeep", "LDV", "GWM", "BYD",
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
// ALTERNATOR DATA
// ─────────────────────────────────────────────────────────────────────────────

interface AlternatorLookup {
  makes: string[];
  models?: string[];
  engineType: EngineType;
  typicalAmps: number;
  rangeLabel: string;
  note?: string;
}

const ALTERNATOR_DB: AlternatorLookup[] = [
  { makes: ["Mercedes-Benz"], models: ["Sprinter 313", "Sprinter 315", "Sprinter 316"], engineType: "diesel", typicalAmps: 120, rangeLabel: "90–180A", note: "Varies by engine spec and year" },
  { makes: ["Mercedes-Benz"], models: ["Sprinter 319", "Vito", "Viano", "V-Class"], engineType: "diesel", typicalAmps: 150, rangeLabel: "120–180A" },
  { makes: ["Ford"], models: ["Transit", "Transit Custom"], engineType: "diesel", typicalAmps: 90, rangeLabel: "90–150A", note: "2.0 EcoBlue typically 90–115A" },
  { makes: ["Ford"], models: ["E-Transit"], engineType: "diesel", typicalAmps: 0, rangeLabel: "N/A", note: "Electric vehicle — no alternator" },
  { makes: ["Volkswagen"], models: ["Transporter T5", "Transporter T6", "Transporter T6.1"], engineType: "diesel", typicalAmps: 90, rangeLabel: "90–140A" },
  { makes: ["Volkswagen"], models: ["Crafter"], engineType: "diesel", typicalAmps: 120, rangeLabel: "90–150A" },
  { makes: ["Fiat"], models: ["Ducato"], engineType: "diesel", typicalAmps: 90, rangeLabel: "90–120A" },
  { makes: ["Renault"], models: ["Master", "Trafic"], engineType: "diesel", typicalAmps: 90, rangeLabel: "90–120A" },
  { makes: ["Peugeot"], models: ["Boxer", "Expert"], engineType: "diesel", typicalAmps: 90, rangeLabel: "90–120A" },
  { makes: ["Citroën"], models: ["Relay", "Dispatch"], engineType: "diesel", typicalAmps: 90, rangeLabel: "90–120A" },
  { makes: ["Toyota"], models: ["HiAce"], engineType: "diesel", typicalAmps: 100, rangeLabel: "80–130A" },
  { makes: ["Nissan"], models: ["NV400", "NV300", "NV200"], engineType: "diesel", typicalAmps: 90, rangeLabel: "80–110A" },
  { makes: ["RAM"], models: ["ProMaster 1500", "ProMaster 2500", "ProMaster 3500"], engineType: "diesel", typicalAmps: 120, rangeLabel: "120–160A" },
  { makes: ["Chevrolet", "GMC"], engineType: "petrol", typicalAmps: 145, rangeLabel: "130–160A" },
  { makes: ["Winnebago", "Thor Motor Coach", "Forest River", "Coachmen", "Jayco", "Fleetwood"], engineType: "petrol", typicalAmps: 145, rangeLabel: "130–160A", note: "Class A/C on GM/Ford chassis" },
  { makes: ["Airstream", "Roadtrek", "Pleasure-Way"], engineType: "diesel", typicalAmps: 120, rangeLabel: "90–150A", note: "Sprinter-based — see Sprinter specs" },
  { makes: ["Hymer", "Bürstner", "Dethleffs", "Knaus", "Hobby", "Carado", "Adria"], engineType: "diesel", typicalAmps: 120, rangeLabel: "90–150A", note: "Fiat Ducato or Mercedes Sprinter base" },
  { makes: ["Beneteau", "Jeanneau", "Catalina", "Hunter", "Bavaria", "Hanse", "Dufour", "Hallberg-Rassy", "Oyster"], engineType: "inboard", typicalAmps: 70, rangeLabel: "50–100A", note: "Typical Yanmar/Volvo inboard diesel" },
  { makes: ["Lagoon", "Leopard", "Fountaine Pajot"], engineType: "inboard", typicalAmps: 70, rangeLabel: "50–100A", note: "Catamaran — typically two engines, two alternators" },
  { makes: ["Sunseeker", "Princess", "Azimut", "Riviera", "Maritimo", "Hatteras", "Viking"], engineType: "inboard", typicalAmps: 120, rangeLabel: "80–160A", note: "High-output alternators common on powerboats" },
  { makes: ["Nordhavn", "Selene", "Krogen"], engineType: "inboard", typicalAmps: 100, rangeLabel: "80–130A", note: "Long-range trawlers — often external regulator fitted" },
  { makes: ["Custom / Homebuilt"], engineType: "inboard", typicalAmps: 70, rangeLabel: "50–100A", note: "Varies widely — check your engine spec" },
];

const CLASS_DEFAULTS: Record<string, { engineType: EngineType; typicalAmps: number; rangeLabel: string; note: string }> = {
  van: { engineType: "diesel", typicalAmps: 90, rangeLabel: "80–120A", note: "Typical diesel van — check your owner\'s manual or alternator label" },
  rv: { engineType: "diesel", typicalAmps: 120, rangeLabel: "90–150A", note: "Typical motorhome — varies by chassis and engine" },
  marine: { engineType: "inboard", typicalAmps: 70, rangeLabel: "50–100A", note: "Typical inboard diesel — check your engine spec" },
  ute: { engineType: "diesel", typicalAmps: 90, rangeLabel: "80–120A", note: "Typical diesel 4WD / ute — check your owner\'s manual" },
};

function lookupAlternator(
  setupType: string,
  make: string,
  model: string
): { typicalAmps: number; rangeLabel: string; engineType: EngineType; note?: string; confidence: "high" | "low" } {
  if (!make) {
    const def = CLASS_DEFAULTS[setupType] || CLASS_DEFAULTS.van;
    return { ...def, confidence: "low" };
  }
  const modelMatch = ALTERNATOR_DB.find(
    (entry) =>
      entry.makes.some((m) => m.toLowerCase() === make.toLowerCase()) &&
      entry.models?.some((mod) => mod.toLowerCase() === model?.toLowerCase())
  );
  if (modelMatch) {
    return { typicalAmps: modelMatch.typicalAmps, rangeLabel: modelMatch.rangeLabel, engineType: modelMatch.engineType, note: modelMatch.note, confidence: "high" };
  }
  const makeMatch = ALTERNATOR_DB.find(
    (entry) =>
      entry.makes.some((m) => m.toLowerCase() === make.toLowerCase()) &&
      !entry.models
  );
  if (makeMatch) {
    return { typicalAmps: makeMatch.typicalAmps, rangeLabel: makeMatch.rangeLabel, engineType: makeMatch.engineType, note: makeMatch.note, confidence: "high" };
  }
  const def = CLASS_DEFAULTS[setupType] || CLASS_DEFAULTS.van;
  return { ...def, confidence: "low" };
}

const ALTERNATOR_TYPE_INFO: Record<AlternatorType, { label: string; desc: string; icon: string }> = {
  standard: {
    label: "Standard",
    icon: "ri-settings-3-line",
    desc: "Fixed voltage output (~14.4V). Common in pre-2015 vehicles. Works well with a DC-DC charger.",
  },
  smart: {
    label: "Smart / Variable",
    icon: "ri-cpu-line",
    desc: "Variable voltage managed by the ECU — standard in most post-2015 vehicles. A DC-DC charger is essential.",
  },
};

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
  currentVehicle: VehicleSelection | null;
  onVehicleChange: (vehicle: VehicleSelection | null) => void;
  alternatorValue: AlternatorDetails | null;
  onAlternatorChange: (details: AlternatorDetails | null) => void;
  readOnly?: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// AUTOCOMPLETE FIELD (compact inline version)
// ─────────────────────────────────────────────────────────────────────────────

interface AutocompleteFieldProps {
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

function AutocompleteField({ label, placeholder, value, options, onChange, onSelect, disabled, color, icon }: AutocompleteFieldProps) {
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
      <label className="block text-[10px] font-semibold text-white/30 uppercase tracking-wider mb-1">{label}</label>
      <div className="relative">
        <div className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 flex items-center justify-center pointer-events-none">
          <i className={`${icon} text-white/25 text-[10px]`} />
        </div>
        <input
          type="text"
          value={value}
          disabled={disabled}
          placeholder={disabled ? "—" : placeholder}
          onChange={(e) => { onChange(e.target.value); setOpen(true); }}
          onFocus={() => !disabled && setOpen(true)}
          onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
          className={`w-full bg-[#111] border rounded-lg pl-7 pr-6 py-2 text-xs text-white placeholder-white/20 focus:outline-none transition-colors ${
            disabled
              ? "border-white/5 opacity-40 cursor-not-allowed"
              : "border-white/10 focus:border-white/25 cursor-text"
          }`}
        />
        {value && !disabled && (
          <button
            onClick={() => { onChange(""); onSelect(""); setOpen(false); }}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center cursor-pointer"
          >
            <i className="ri-close-line text-white/25 text-[10px]" />
          </button>
        )}
        {open && filtered.length > 0 && !disabled && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-[#1e1e1e] border border-white/15 rounded-xl overflow-hidden z-50 max-h-44 overflow-y-auto">
            {filtered.slice(0, 20).map((opt) => (
              <button
                key={opt}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(opt);
                  onChange(opt);
                  setOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-xs transition-colors border-b border-white/5 last:border-0 flex items-center gap-2 ${
                  value === opt ? "text-white" : "text-white/55 hover:text-white hover:bg-white/5"
                }`}
                style={value === opt ? { backgroundColor: `${color}15`, color } : {}}
              >
                {value === opt && <i className="ri-check-line text-[10px] flex-shrink-0" style={{ color }} />}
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

export default function VehicleAlternatorCard({
  setupType, color, currentVehicle, onVehicleChange, alternatorValue, onAlternatorChange, readOnly,
}: Props) {
  // ── Vehicle state ──
  const [make, setMake] = useState(currentVehicle?.make || "");
  const [model, setModel] = useState(currentVehicle?.model || "");
  const [year, setYear] = useState(currentVehicle?.year || "");

  // ── Alternator state ──
  const hasExistingAlt = alternatorValue != null && alternatorValue.alternatorAmps > 0;
  const [hasAlternator, setHasAlternator] = useState<boolean>(alternatorValue?.hasAlternator ?? true);
  const [alternatorAmps, setAlternatorAmps] = useState<number>(hasExistingAlt ? alternatorValue!.alternatorAmps : 0);
  const [alternatorType, setAlternatorType] = useState<AlternatorType>(alternatorValue?.alternatorType ?? "standard");
  const [engineType, setEngineType] = useState<EngineType>(alternatorValue?.engineType ?? (setupType === "marine" ? "inboard" : "diesel"));
  const [ampsRaw, setAmpsRaw] = useState<string>(hasExistingAlt ? String(alternatorValue!.alternatorAmps) : "");
  const [lookupApplied, setLookupApplied] = useState(false);
  const [showUpdatedBanner, setShowUpdatedBanner] = useState(false);
  const [lastLookupResult, setLastLookupResult] = useState<ReturnType<typeof lookupAlternator> | null>(null);
  const vehicleKeyRef = useRef(`${currentVehicle?.make ?? ""}|${currentVehicle?.model ?? ""}|${currentVehicle?.year ?? ""}`);

  const makes = getMakesForType(setupType);
  const models = make ? getModelsForMake(setupType, make) : [];

  const typeLabel =
    setupType === "van" ? "Van" :
    setupType === "rv" ? "RV / Motorhome" :
    setupType === "ute" ? "4WD / ute" :
    "Boat";
  const typeIcon =
    setupType === "van" ? "ri-car-line" :
    setupType === "rv" ? "ri-caravan-line" :
    setupType === "ute" ? "ri-truck-line" :
    "ri-ship-line";

  // Sync vehicle when loaded from outside
  useEffect(() => {
    setMake(currentVehicle?.make || "");
    setModel(currentVehicle?.model || "");
    setYear(currentVehicle?.year || "");
  }, [currentVehicle?.make, currentVehicle?.model, currentVehicle?.year]);

  // Sync alternator when loaded from outside
  useEffect(() => {
    if (alternatorValue === null) return;
    setHasAlternator(alternatorValue.hasAlternator ?? true);
    setAlternatorAmps(alternatorValue.alternatorAmps ?? 90);
    setAlternatorType(alternatorValue.alternatorType ?? "standard");
    setEngineType(alternatorValue.engineType ?? (setupType === "marine" ? "inboard" : "diesel"));
    setAmpsRaw(String(alternatorValue.alternatorAmps ?? 90));
    setLookupApplied(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alternatorValue?.hasAlternator, alternatorValue?.alternatorAmps, alternatorValue?.alternatorType, alternatorValue?.engineType]);

  // Auto-populate alternator from vehicle lookup
  const vehicleKey = `${make}|${model}|${year}`;
  useEffect(() => {
    if (!make || !model || !year) return;
    if (vehicleKey === vehicleKeyRef.current && lookupApplied) return;
    vehicleKeyRef.current = vehicleKey;

    const result = lookupAlternator(setupType, make, model);
    if (result.typicalAmps > 0) {
      setAlternatorAmps(result.typicalAmps);
      setAmpsRaw(String(result.typicalAmps));
      setEngineType(result.engineType);
      setLastLookupResult(result);
      setLookupApplied(true);
      setShowUpdatedBanner(true);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicleKey]);

  // Emit alternator changes
  useEffect(() => {
    if (!hasAlternator) {
      onAlternatorChange({ hasAlternator: false, alternatorAmps: 0, alternatorType, engineType });
      return;
    }
    onAlternatorChange({ hasAlternator, alternatorAmps, alternatorType, engineType });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasAlternator, alternatorAmps, alternatorType, engineType]);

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

  const handleAmpsChange = (raw: string) => {
    setAmpsRaw(raw);
    const v = parseInt(raw, 10);
    if (!isNaN(v) && v >= 0 && v <= 400) {
      setAlternatorAmps(v);
      setLookupApplied(true);
    }
  };

  const handleAmpsBlur = () => {
    const v = parseInt(ampsRaw, 10);
    if (isNaN(v) || v < 0 || v > 400) {
      setAmpsRaw(String(alternatorAmps));
    }
  };

  const isComplete = !!(make && model && year);
  // Use the stored lookup result for the badge (accurate confidence), fall back to live lookup only if no stored result
  const badgeLookup = lastLookupResult ?? (make ? lookupAlternator(setupType, make, model) : null);

  return (
    <div className="bg-[#1a1a1a] border border-white/10 rounded-xl p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${color}20` }}>
            <i className={`${typeIcon} text-sm`} style={{ color }} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">Your {typeLabel}</h3>
            <p className="text-[10px] text-white/35">Vehicle &amp; alternator details</p>
          </div>
        </div>
        {isComplete && (
          <div
            className="flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full border"
            style={{ backgroundColor: `${color}12`, borderColor: `${color}28`, color }}
          >
            <i className="ri-check-line text-[10px]" />
            {make} {model} {year}
          </div>
        )}
      </div>

      {/* Vehicle selectors — compact 3-column row */}
      <div className="flex gap-2 mb-3">
        <AutocompleteField
          label="Make"
          placeholder="Search..."
          value={make}
          options={makes}
          onChange={setMake}
          onSelect={handleMakeSelect}
          color={color}
          icon="ri-building-line"
        />
        <AutocompleteField
          label="Model"
          placeholder="Model..."
          value={model}
          options={models}
          onChange={setModel}
          onSelect={handleModelSelect}
          disabled={!make}
          color={color}
          icon="ri-car-line"
        />
        <AutocompleteField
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
        <div className="mb-3">
          <button
            onClick={() => { setMake(""); setModel(""); setYear(""); onVehicleChange(null); }}
            className="flex items-center gap-1 text-[10px] text-white/25 hover:text-white/50 cursor-pointer transition-colors"
          >
            <i className="ri-close-line text-[10px]" />
            Clear selection
          </button>
        </div>
      )}

      {/* Divider */}
      <div className="border-t border-white/8 my-3" />

      {/* Alternator section */}
      <div className="flex items-center gap-2 mb-3">
        <div className="w-5 h-5 flex items-center justify-center rounded-md" style={{ backgroundColor: `${color}18` }}>
          <i className="ri-settings-3-line text-[10px]" style={{ color }} />
        </div>
        <p className="text-xs font-bold text-white">Alternator</p>
        <p className="text-[10px] text-white/30 ml-1">— used for DC-DC charger sizing</p>
      </div>

      {/* Updated banner */}
      {showUpdatedBanner && make && model && year && (
        <div
          className="flex items-start gap-2 rounded-lg px-3 py-2 mb-3 border"
          style={{ backgroundColor: `${color}10`, borderColor: `${color}25` }}
        >
          <i className="ri-car-line text-[10px] mt-0.5 flex-shrink-0" style={{ color }} />
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-semibold leading-tight" style={{ color }}>
              Alternator data updated for {make} {model} ({year})
            </p>
            <p className="text-[10px] text-white/35 mt-0.5 leading-relaxed">
              Please verify this matches your vehicle — actual output varies by engine spec, year, and upgrades. This data is used to size your DC-DC charger.
            </p>
          </div>
          <button
            onClick={() => setShowUpdatedBanner(false)}
            className="flex-shrink-0 w-4 h-4 flex items-center justify-center cursor-pointer opacity-40 hover:opacity-80 transition-opacity"
          >
            <i className="ri-close-line text-[10px] text-white" />
          </button>
        </div>
      )}

      {/* Marine: engine toggle */}
      {setupType === "marine" && (
        <div className="mb-3">
          <p className="text-[10px] font-semibold text-white/35 uppercase tracking-wider mb-1.5">Engine fitted?</p>
          <div className="flex gap-2">
            {[{ val: true, label: "Yes" }, { val: false, label: "No — sail / electric" }].map((opt) => (
              <button
                key={String(opt.val)}
                onClick={() => !readOnly && setHasAlternator(opt.val)}
                className="flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap"
                style={hasAlternator === opt.val
                  ? { backgroundColor: `${color}18`, borderColor: `${color}50`, color }
                  : { backgroundColor: "rgba(255,255,255,0.04)", borderColor: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.4)" }
                }
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {hasAlternator && (
        <>
          {/* Alternator type — compact */}
          <div className="mb-3">
            <p className="text-[10px] font-semibold text-white/35 uppercase tracking-wider mb-1.5">Type</p>
            <div className="flex gap-2">
              {(["standard", "smart"] as AlternatorType[]).map((type) => {
                const info = ALTERNATOR_TYPE_INFO[type];
                const isSelected = alternatorType === type;
                return (
                  <button
                    key={type}
                    onClick={() => !readOnly && setAlternatorType(type)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border transition-all cursor-pointer whitespace-nowrap"
                    style={isSelected
                      ? { backgroundColor: `${color}18`, borderColor: `${color}50`, color }
                      : { backgroundColor: "rgba(255,255,255,0.04)", borderColor: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.4)" }
                    }
                  >
                    <i className={`${info.icon} text-xs`} />
                    <span className="text-xs font-semibold">{info.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-white/30 mt-1.5 leading-relaxed">
              {ALTERNATOR_TYPE_INFO[alternatorType].desc}
            </p>
          </div>

          {/* Output */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-[10px] font-semibold text-white/35 uppercase tracking-wider">Output</p>
              {badgeLookup && (
                <span className={`text-[10px] px-2 py-0.5 rounded-full border ${
                  badgeLookup.confidence === "high"
                    ? "bg-[var(--color-success)]/10 border-[var(--color-success)]/20 text-[var(--color-success)]"
                    : "bg-white/5 border-white/10 text-white/30"
                }`}>
                  {badgeLookup.confidence === "high" ? "Looked up" : "Estimate"} · {badgeLookup.rangeLabel}
                </span>
              )}
            </div>
            <div className="relative">
              <input
                type="number"
                min={0}
                max={400}
                step={5}
                value={ampsRaw}
                placeholder={make ? "Enter amps..." : "Select vehicle to auto-fill"}
                onChange={(e) => !readOnly && handleAmpsChange(e.target.value)}
                onBlur={handleAmpsBlur}
                readOnly={readOnly}
                className="w-full bg-[#111] border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-white/25 pr-10 placeholder-white/20"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 text-xs font-mono">A</span>
            </div>
            {!make && (
              <p className="text-[10px] text-white/25 mt-1 flex items-center gap-1">
                <i className="ri-car-line text-[10px]" />
                Select your vehicle above to auto-populate.
              </p>
            )}
            {badgeLookup?.note && (
              <p className="text-[10px] text-white/25 mt-1 flex items-center gap-1">
                <i className="ri-information-line text-[10px]" />
                {badgeLookup.note}
              </p>
            )}
          </div>
        </>
      )}

      {!hasAlternator && setupType === "marine" && (
        <div className="bg-[#111] rounded-lg px-3 py-2 flex items-start gap-2 border border-white/5">
          <i className="ri-sun-line text-[#f97316] text-xs mt-0.5 flex-shrink-0" />
          <p className="text-[10px] text-white/40 leading-relaxed">
            Solar and wind will be your primary charging sources. Battery sizing and autonomy become more critical.
          </p>
        </div>
      )}
    </div>
  );
}
