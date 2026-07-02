import { useState, useEffect } from "react";
import type { AlternatorDetails, AlternatorType, EngineType } from "@/pages/rig-hub/loads/data";

// ─────────────────────────────────────────────────────────────────────────────
// ALTERNATOR LOOKUP DATABASE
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
  { makes: ["Mercedes-Benz"], models: ["Sprinter 313", "Sprinter 316"], engineType: "diesel", typicalAmps: 120, rangeLabel: "90–180A", note: "Varies by engine spec and year" },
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

// ─────────────────────────────────────────────────────────────────────────────
// ALTERNATOR TYPE INFO
// ─────────────────────────────────────────────────────────────────────────────

const ALTERNATOR_TYPE_INFO: Record<AlternatorType, { label: string; desc: string; icon: string }> = {
  standard: {
    label: "Standard / Traditional",
    icon: "ri-settings-3-line",
    desc: "Fixed voltage output (~14.4V). Common in pre-2015 vehicles and most marine engines. Works well with a DC-DC charger which isolates your starter battery and provides a clean, regulated charge to your aux battery.",
  },
  smart: {
    label: "Smart / Variable",
    icon: "ri-cpu-line",
    desc: "Variable voltage managed by the vehicle ECU — standard in most post-2015 vehicles. The alternator output fluctuates intentionally to reduce fuel consumption. A DC-DC charger is essential, not optional — direct connection will result in poor charging and potential ECU faults.",
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// PROPS
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  setupType: "van" | "rv" | "marine" | "ute";
  color: string;
  vehicleMake?: string;
  vehicleModel?: string;
  vehicleYear?: string;
  value: AlternatorDetails | null;
  onChange: (details: AlternatorDetails | null) => void;
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

export default function AlternatorCard({ setupType, color, vehicleMake, vehicleModel, vehicleYear, value, onChange }: Props) {
  const [hasAlternator, setHasAlternator] = useState<boolean>(value?.hasAlternator ?? true);
  // Only pre-populate amps if we have a saved value or a vehicle make; otherwise blank
  const hasExistingValue = value != null && value.alternatorAmps > 0;
  const [alternatorAmps, setAlternatorAmps] = useState<number>(hasExistingValue ? value!.alternatorAmps : 0);
  const [alternatorType, setAlternatorType] = useState<AlternatorType>(value?.alternatorType ?? "standard");
  const [engineType, setEngineType] = useState<EngineType>(value?.engineType ?? (setupType === "marine" ? "inboard" : "diesel"));
  const [ampsRaw, setAmpsRaw] = useState<string>(hasExistingValue ? String(value!.alternatorAmps) : "");
  const [lookupApplied, setLookupApplied] = useState(false);
  const [showVehicleUpdatedBanner, setShowVehicleUpdatedBanner] = useState(false);
  const prevVehicleRef = useState<string>(() => `${vehicleMake ?? ""}|${vehicleModel ?? ""}|${vehicleYear ?? ""}`)[0];

  // Sync internal state when a saved setup is loaded from outside
  useEffect(() => {
    if (value === null) return;
    setHasAlternator(value.hasAlternator ?? true);
    setAlternatorAmps(value.alternatorAmps ?? 90);
    setAlternatorType(value.alternatorType ?? "standard");
    setEngineType(value.engineType ?? (setupType === "marine" ? "inboard" : "diesel"));
    setAmpsRaw(String(value.alternatorAmps ?? 90));
    // Reset lookup flag so vehicle-based lookup doesn't override the restored value
    setLookupApplied(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value?.hasAlternator, value?.alternatorAmps, value?.alternatorType, value?.engineType]);

  // Auto-populate from vehicle lookup whenever make/model/year all change together
  // (i.e. a complete vehicle selection). Re-runs whenever the vehicle key changes.
  const vehicleKey = `${vehicleMake ?? ""}|${vehicleModel ?? ""}|${vehicleYear ?? ""}`;
  const prevVehicleKeyRef = useState<{ current: string }>(() => ({ current: prevVehicleRef }))[0];

  useEffect(() => {
    // Only trigger when we have a complete vehicle selection (make + model + year)
    if (!vehicleMake || !vehicleModel || !vehicleYear) return;
    // Skip if the vehicle hasn't actually changed
    if (vehicleKey === prevVehicleKeyRef.current && lookupApplied) return;
    prevVehicleKeyRef.current = vehicleKey;

    const result = lookupAlternator(setupType, vehicleMake, vehicleModel);
    if (result.typicalAmps > 0) {
      setAlternatorAmps(result.typicalAmps);
      setAmpsRaw(String(result.typicalAmps));
      setEngineType(result.engineType);
      setLookupApplied(true);
      setShowVehicleUpdatedBanner(true);
      setTimeout(() => setShowVehicleUpdatedBanner(false), 5000);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicleKey]);

  useEffect(() => {
    if (!hasAlternator) {
      onChange({ hasAlternator: false, alternatorAmps: 0, alternatorType, engineType });
      return;
    }
    onChange({ hasAlternator, alternatorAmps, alternatorType, engineType });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasAlternator, alternatorAmps, alternatorType, engineType]);

  const lookup = vehicleMake
    ? lookupAlternator(setupType, vehicleMake, vehicleModel || "")
    : null;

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

  return (
    <div className="bg-[#1a1a1a] border border-white/10 rounded-xl p-4">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <div
          className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ backgroundColor: `${color}20`, border: `1px solid ${color}30` }}
        >
          <i className="ri-settings-3-line text-sm" style={{ color }} />
        </div>
        <div>
          <h3 className="text-sm font-bold text-white">Alternator</h3>
          <p className="text-[11px] text-white/35">Used for DC-DC charger sizing — size your DC-DC to no more than 50% of alternator output</p>
        </div>
      </div>

      {/* Vehicle updated banner */}
      {showVehicleUpdatedBanner && vehicleMake && vehicleModel && vehicleYear && (
        <div
          className="flex items-start gap-2.5 rounded-xl px-3 py-2.5 mb-4 border"
          style={{ backgroundColor: `${color}10`, borderColor: `${color}30` }}
        >
          <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
            <i className="ri-car-line text-xs" style={{ color }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold" style={{ color }}>
              Alternator data updated for {vehicleMake} {vehicleModel} ({vehicleYear})
            </p>
            <p className="text-[10px] text-white/40 mt-0.5 leading-relaxed">
              We&apos;ve pre-filled the alternator output based on your vehicle. Please verify this against your owner&apos;s manual or alternator label — actual output varies by engine spec, year, and optional upgrades. This value is used to size your DC-DC charger.
            </p>
          </div>
        </div>
      )}

      {/* Marine: has alternator toggle */}
      {setupType === "marine" && (
        <div className="mb-4">
          <p className="text-[10px] font-semibold text-white/40 uppercase tracking-wider mb-2">Engine fitted?</p>
          <div className="flex gap-2">
            {[
              { val: true, label: "Yes" },
              { val: false, label: "No — sail / electric" },
            ].map((opt) => (
              <button
                key={String(opt.val)}
                onClick={() => setHasAlternator(opt.val)}
                className="flex-1 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap"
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
          {/* Alternator type — side-by-side buttons */}
          <div className="mb-4">
            <p className="text-[10px] font-semibold text-white/40 uppercase tracking-wider mb-2">Alternator Type</p>
            <div className="flex gap-2 mb-2">
              {(["standard", "smart"] as AlternatorType[]).map((type) => {
                const info = ALTERNATOR_TYPE_INFO[type];
                const isSelected = alternatorType === type;
                return (
                  <button
                    key={type}
                    onClick={() => setAlternatorType(type)}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border transition-all cursor-pointer whitespace-nowrap"
                    style={isSelected
                      ? { backgroundColor: `${color}18`, borderColor: `${color}50`, color }
                      : { backgroundColor: "rgba(255,255,255,0.04)", borderColor: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.4)" }
                    }
                  >
                    <i className={`${info.icon} text-sm`} />
                    <span className="text-xs font-bold">{info.label}</span>
                  </button>
                );
              })}
            </div>
            {/* Description for selected type */}
            <div className="flex items-start gap-2 bg-white/3 border border-white/6 rounded-lg px-3 py-2.5">
              <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                <i className="ri-information-line text-white/30 text-xs" />
              </div>
              <p className="text-[10px] text-white/40 leading-relaxed">
                {ALTERNATOR_TYPE_INFO[alternatorType].desc}
              </p>
            </div>
          </div>

          {/* Alternator output — text input only */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-semibold text-white/40 uppercase tracking-wider">Output</p>
              {lookup && (
                <span className={`text-[10px] px-2 py-0.5 rounded-full border ${
                  lookup.confidence === "high"
                    ? "bg-[var(--color-success)]/10 border-[var(--color-success)]/20 text-[var(--color-success)]"
                    : "bg-white/5 border-white/10 text-white/30"
                }`}>
                  {lookup.confidence === "high" ? "Looked up" : "Estimate"} · {lookup.rangeLabel}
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
                placeholder={vehicleMake ? "Enter amps..." : "Select vehicle to auto-fill"}
                onChange={(e) => handleAmpsChange(e.target.value)}
                onBlur={handleAmpsBlur}
                className="w-full bg-[#111] border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-white/25 pr-10 placeholder-white/20"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 text-xs font-mono">A</span>
            </div>
            {!vehicleMake && (
              <p className="text-[10px] text-white/25 mt-1.5 flex items-center gap-1">
                <i className="ri-car-line text-[10px]" />
                Select your vehicle above to auto-populate the alternator output.
              </p>
            )}
            {lookup?.note && (
              <p className="text-[10px] text-white/25 mt-1.5 flex items-center gap-1">
                <i className="ri-information-line text-[10px]" />
                {lookup.note}
              </p>
            )}
          </div>

        </>
      )}

      {/* No alternator state */}
      {!hasAlternator && setupType === "marine" && (
        <div className="bg-[#111] rounded-lg px-3 py-2.5 flex items-start gap-2 border border-white/5">
          <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
            <i className="ri-sun-line text-[#f97316] text-xs" />
          </div>
          <p className="text-[10px] text-white/40 leading-relaxed">
            Solar and wind will be your primary charging sources. Battery sizing and autonomy become more critical.
          </p>
        </div>
      )}
    </div>
  );
}
