/**
 * MiniWizard — 2-question "quick size" for homepage guests
 *
 * "What are you building?" + "How many appliances?" → instant rough estimate
 * With "refine this in the full wizard" CTA
 */

import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";

interface BuildType {
  id: string;
  label: string;
  icon: string;
  color: string;
  defaultVoltage: number;
  typicalLoads: number;
  baseSolarW: number;
  baseBatteryAh: number;
}

const BUILD_TYPES: BuildType[] = [
  { id: "van", label: "Van / Campervan", icon: "ri-car-line", color: "var(--color-build)", defaultVoltage: 12, typicalLoads: 6, baseSolarW: 200, baseBatteryAh: 100 },
  { id: "caravan", label: "Caravan / RV", icon: "ri-bus-line", color: "var(--color-build)", defaultVoltage: 12, typicalLoads: 8, baseSolarW: 300, baseBatteryAh: 150 },
  { id: "cabin", label: "Off-Grid Cabin", icon: "ri-home-3-line", color: "var(--color-learn)", defaultVoltage: 24, typicalLoads: 12, baseSolarW: 600, baseBatteryAh: 200 },
  { id: "boat", label: "Boat / Marine", icon: "ri-ship-line", color: "var(--color-travel)", defaultVoltage: 12, typicalLoads: 7, baseSolarW: 250, baseBatteryAh: 120 },
  { id: "ute", label: "Ute / Tray", icon: "ri-truck-line", color: "var(--color-build)", defaultVoltage: 12, typicalLoads: 4, baseSolarW: 160, baseBatteryAh: 80 },
  { id: "shed", label: "Shed / Workshop", icon: "ri-tools-line", color: "var(--color-community)", defaultVoltage: 24, typicalLoads: 6, baseSolarW: 400, baseBatteryAh: 150 },
];

const APPLIANCE_COUNTS = [
  { label: "Just a few", count: 3, multiplier: 0.6 },
  { label: "Moderate", count: 6, multiplier: 1.0 },
  { label: "Quite a few", count: 10, multiplier: 1.5 },
  { label: "Lots", count: 15, multiplier: 2.2 },
];

export default function MiniWizard() {
  const navigate = useNavigate();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [selectedType, setSelectedType] = useState<BuildType | null>(null);
  const [selectedApplianceLevel, setSelectedApplianceLevel] = useState<(typeof APPLIANCE_COUNTS)[0] | null>(null);
  const [animating, setAnimating] = useState(false);

  const handleTypeSelect = useCallback((type: BuildType) => {
    setSelectedType(type);
    setAnimating(true);
    setTimeout(() => {
      setStep(1);
      setAnimating(false);
    }, 300);
  }, []);

  const handleApplianceSelect = useCallback((level: (typeof APPLIANCE_COUNTS)[0]) => {
    setSelectedApplianceLevel(level);
    setAnimating(true);
    setTimeout(() => {
      setStep(2);
      setAnimating(false);
    }, 300);
  }, []);

  const handleRestart = () => {
    setStep(0);
    setSelectedType(null);
    setSelectedApplianceLevel(null);
  };

  const handleRefine = () => {
    // Store mini-wizard result in sessionStorage for the full wizard to pick up
    if (selectedType && selectedApplianceLevel) {
      const estimate = {
        type: selectedType.id,
        voltage: selectedType.defaultVoltage,
        solarW: Math.round(selectedType.baseSolarW * selectedApplianceLevel.multiplier),
        batteryAh: Math.round(selectedType.baseBatteryAh * selectedApplianceLevel.multiplier),
        loadCount: selectedApplianceLevel.count,
      };
      try {
        sessionStorage.setItem("offgrid_mini_wizard_estimate", JSON.stringify(estimate));
      } catch { /* ignore */ }
    }
    navigate("/rigs");
  };

  // Calculate estimate
  const estimate = selectedType && selectedApplianceLevel
    ? {
        solarW: Math.round(selectedType.baseSolarW * selectedApplianceLevel.multiplier),
        batteryAh: Math.round(selectedType.baseBatteryAh * selectedApplianceLevel.multiplier),
        voltage: selectedType.defaultVoltage,
        dailyWh: Math.round(selectedType.baseSolarW * selectedApplianceLevel.multiplier * 4 * 0.75),
      }
    : null;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "white", borderColor: "#e0dbd0" }}>
      {/* Header */}
      <div className="px-6 py-4 border-b" style={{ borderColor: "#e0dbd0", background: "color-mix(in srgb, var(--color-build) 4%, white)" }}>
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
            <i className="ri-magic-line text-sm" style={{ color: "var(--color-build)" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Quick Size Calculator</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>2 questions. 10 seconds. Rough estimate.</p>
          </div>
        </div>
      </div>

      <div className="p-6">
        {/* Step 0: Build type */}
        {step === 0 && (
          <div className={`transition-all duration-300 ${animating ? "opacity-0 translate-x-4" : "opacity-100 translate-x-0"}`}>
            <p className="text-xs font-semibold mb-3" style={{ color: "var(--color-ink)" }}>What are you building?</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {BUILD_TYPES.map((type) => (
                <button
                  key={type.id}
                  onClick={() => handleTypeSelect(type)}
                  className="flex flex-col items-center gap-2 p-4 rounded-xl border text-center transition-all cursor-pointer group"
                  style={{
                    background: "white",
                    borderColor: "#e0dbd0",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = type.color;
                    e.currentTarget.style.background = `color-mix(in srgb, ${type.color} 4%, white)`;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = "#e0dbd0";
                    e.currentTarget.style.background = "white";
                  }}
                >
                  <div
                    className="w-10 h-10 flex items-center justify-center rounded-xl"
                    style={{ background: `color-mix(in srgb, ${type.color} 10%, transparent)` }}
                  >
                    <i className={`${type.icon} text-lg`} style={{ color: type.color }} />
                  </div>
                  <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{type.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 1: Appliance count */}
        {step === 1 && selectedType && (
          <div className={`transition-all duration-300 ${animating ? "opacity-0 translate-x-4" : "opacity-100 translate-x-0"}`}>
            <div className="flex items-center gap-2 mb-3">
              <button
                onClick={handleRestart}
                className="text-[10px] font-semibold cursor-pointer transition-colors"
                style={{ color: "#a0b0a4" }}
              >
                <i className="ri-arrow-left-line mr-1" />Back
              </button>
              <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
                How many appliances? <span className="text-[10px] font-normal" style={{ color: "var(--color-ink-muted)" }}>({selectedType.label})</span>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {APPLIANCE_COUNTS.map((level) => (
                <button
                  key={level.label}
                  onClick={() => handleApplianceSelect(level)}
                  className="flex flex-col items-center gap-1.5 p-4 rounded-xl border text-center transition-all cursor-pointer"
                  style={{
                    background: "white",
                    borderColor: "#e0dbd0",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = selectedType.color;
                    e.currentTarget.style.background = `color-mix(in srgb, ${selectedType.color} 4%, white)`;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = "#e0dbd0";
                    e.currentTarget.style.background = "white";
                  }}
                >
                  <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{level.label}</span>
                  <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>~{level.count} appliances</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: Result */}
        {step === 2 && estimate && selectedType && (
          <div className={`transition-all duration-300 ${animating ? "opacity-0 translate-x-4" : "opacity-100 translate-x-0"}`}>
            <div className="text-center mb-5">
              <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-build)" }}>
                Rough Estimate for {selectedType.label}
              </p>
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="p-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-build) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-build) 15%, #e0dbd0)" }}>
                  <p className="text-2xl font-black" style={{ color: "var(--color-build)" }}>{estimate.batteryAh}Ah</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>LiFePO₄ @ {estimate.voltage}V</p>
                </div>
                <div className="p-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, #e0dbd0)" }}>
                  <p className="text-2xl font-black" style={{ color: "var(--color-learn)" }}>{estimate.solarW}W</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Solar array</p>
                </div>
                <div className="p-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-connect) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-connect) 15%, #e0dbd0)" }}>
                  <p className="text-2xl font-black" style={{ color: "var(--color-connect)" }}>~{Math.round(estimate.dailyWh / 1000)}kWh</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Daily use</p>
                </div>
              </div>
              <p className="text-xs leading-relaxed mb-4" style={{ color: "var(--color-ink-muted)" }}>
                This is a rough starting point. The full wizard uses your exact loads, location, and preferences for a precise sizing.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  onClick={handleRefine}
                  className="inline-flex items-center justify-center gap-2 text-white text-sm font-bold px-6 py-3 rounded-xl cursor-pointer whitespace-nowrap transition-all"
                  style={{ background: "var(--color-build)" }}
                  onMouseEnter={(e) => { e.currentTarget.style.opacity = "0.88"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.opacity = "1"; }}
                >
                  <i className="ri-magic-line" />
                  Refine in Full Wizard
                </button>
                <button
                  onClick={handleRestart}
                  className="inline-flex items-center justify-center gap-2 text-sm font-semibold px-6 py-3 rounded-xl cursor-pointer whitespace-nowrap transition-all"
                  style={{ border: "1px solid #e0dbd0", color: "#6b7c6e", background: "white" }}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#a0b0a4"; e.currentTarget.style.color = "#1c2b1e"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#e0dbd0"; e.currentTarget.style.color = "#6b7c6e"; }}
                >
                  <i className="ri-restart-line" />
                  Start Over
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}