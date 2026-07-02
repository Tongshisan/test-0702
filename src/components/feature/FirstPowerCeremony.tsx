import { useState } from "react";

interface FirstPowerCeremonyProps {
  systemName: string;
  onComplete?: () => void;
}

const STEPS = [
  {
    id: "safety",
    title: "Safety First",
    description: "Disconnect all loads. Verify fuses are in place. Wear safety glasses.",
    icon: "ri-shield-check-line",
    color: "#ef4444",
  },
  {
    id: "battery",
    title: "Battery Connection",
    description: "Connect battery positive first, then negative. Check voltage with multimeter.",
    icon: "ri-battery-2-charge-line",
    color: "#22c55e",
  },
  {
    id: "solar",
    title: "Solar Panel Connection",
    description: "Connect panels to MPPT with breaker OFF. Then turn breaker ON. Watch voltage climb.",
    icon: "ri-sun-line",
    color: "#f59e0b",
  },
  {
    id: "charge",
    title: "First Charge Cycle",
    description: "Let battery charge to 100%. Monitor MPPT display. Check for error codes.",
    icon: "ri-arrow-up-circle-line",
    color: "#6366f1",
  },
  {
    id: "load",
    title: "First Load Test",
    description: "Connect a small 12V load. Verify it runs. Check battery voltage under load.",
    icon: "ri-plug-2-line",
    color: "#0891b2",
  },
  {
    id: "celebrate",
    title: "You Did It!",
    description: "Your system is live. Document this moment in your rig journal.",
    icon: "ri-trophy-line",
    color: "#ec4899",
  },
];

export default function FirstPowerCeremony({ systemName, onComplete }: FirstPowerCeremonyProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [completed, setCompleted] = useState<Set<string>>(new Set());

  const step = STEPS[currentStep];
  const isLast = currentStep === STEPS.length - 1;

  const handleCheck = () => {
    setCompleted((prev) => new Set([...prev, step.id]));
    if (!isLast) {
      setCurrentStep((s) => s + 1);
    } else {
      onComplete?.();
    }
  };

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      <div className="p-5 border-b" style={{ borderColor: "#f0ece4", background: "linear-gradient(135deg, #f0fdf4 0%, #fff 50%, #fefce8 100%)" }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "#22c55e15" }}>
            <i className="ri-flashlight-line text-xl" style={{ color: "#22c55e" }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>First Power Commissioning</p>
            <p className="text-[10px]" style={{ color: "#9aab9d" }}>{systemName} — Step {currentStep + 1} of {STEPS.length}</p>
          </div>
        </div>
      </div>

      <div className="p-5">
        <div className="flex items-center gap-2 mb-4">
          {STEPS.map((s, i) => (
            <div key={s.id} className="flex-1 h-1.5 rounded-full" style={{ background: i <= currentStep ? s.color : "#f0ece4" }} />
          ))}
        </div>

        <div className="flex items-start gap-4 mb-5">
          <div
            className="w-14 h-14 flex items-center justify-center rounded-2xl flex-shrink-0"
            style={{ background: `${step.color}10` }}
          >
            <i className={`${step.icon} text-2xl`} style={{ color: step.color }} />
          </div>
          <div>
            <h3 className="text-base font-extrabold mb-1" style={{ color: "#1c2b1e" }}>{step.title}</h3>
            <p className="text-sm leading-relaxed" style={{ color: "#6b7c6e" }}>{step.description}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleCheck}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: step.color }}
          >
            <i className={isLast ? "ri-trophy-line" : "ri-check-line"} />
            {isLast ? "Complete Commissioning" : "Step Complete"}
          </button>
          {currentStep > 0 && (
            <button
              onClick={() => setCurrentStep((s) => s - 1)}
              className="px-4 py-3 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap border"
              style={{ borderColor: "#e0dbd0", color: "#6b7c6e" }}
            >
              Back
            </button>
          )}
        </div>
      </div>
    </div>
  );
}