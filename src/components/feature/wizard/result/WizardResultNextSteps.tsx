import { cm } from "../wizardUtils";

interface WizardResultNextStepsProps {
  showContent: boolean;
  mode: string;
  isGuest: boolean;
  currentSetup?: { batteryAh: number; solarW: number; inverterW: number | null } | null;
  sizingResult: { batteryAh: number; solarW: number };
  displaySolarW: number;
  days: number;
}

export default function WizardResultNextSteps({
  showContent,
  mode,
  isGuest,
  currentSetup,
  sizingResult,
  displaySolarW,
  days,
}: WizardResultNextStepsProps) {
  const steps = [
    {
      num: "1",
      color: "var(--color-learn)",
      title: mode === "upgrade" && currentSetup
        ? (isGuest ? "Save your upgrade plan — free account" : "Apply this upgrade to your dashboard rig")
        : (isGuest ? "Save your rig to a free account" : "Save this rig to your dashboard"),
      desc: mode === "upgrade" && currentSetup
        ? (isGuest
            ? "Your preview data carries over — current setup, gaps, and upgrade path. One click to lock it in."
            : "Attach this upgrade plan to your rig. Track what to buy, in what order, with verified specs."
          )
        : (isGuest
            ? "Your preview data carries over — no re-entering anything. One click to lock it in."
            : "Review, tweak, and commit your loads. Your rig profile becomes the single source of truth."
          ),
    },
    {
      num: "2",
      color: "var(--color-build)",
      title: mode === "upgrade" && currentSetup
        ? "Compare current vs recommended components"
        : "Browse and compare recommended components",
      desc: mode === "upgrade" && currentSetup
        ? `You have ${currentSetup.batteryAh}Ah · need ${sizingResult.batteryAh}Ah. See the exact battery models and fuse ratings that bridge the gap.`
        : `See inverters, batteries and solar panels matched to your ${sizingResult.batteryAh}Ah · ${displaySolarW}W sizing. Filter by brand, voltage, and budget.`,
    },
    {
      num: "3",
      color: "#f97316",
      title: mode === "upgrade" && currentSetup
        ? "Get Load Planner to plan the install order"
        : "Plan your first trip with this rig",
      desc: mode === "upgrade" && currentSetup
        ? "Upgrading battery size? That might mean your existing cable gauge is undersized. Load Planner flags this in your full rig setup."
        : `Use the trip planner with your ${days}-day autonomy to find how long you can stay off-grid at any destination.`,
    },
  ];

  return (
    <div
      className={`rounded-2xl overflow-hidden mb-5 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-3" : "opacity-0"}`}
      style={{
        background: "var(--color-card)",
        border: "1px solid var(--color-border)",
        boxShadow: "var(--shadow-sm)",
      }}
    >
      <div className="p-4 md:p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: cm("var(--color-learn)", 10) }}>
            <i className="ri-route-line text-sm" style={{ color: "var(--color-learn)" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
              Your next 3 steps
            </p>
            <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>
              Turn this estimate into an actual rig
            </p>
          </div>
        </div>
        <div className="space-y-2.5">
          {steps.map((step) => (
            <div key={step.num} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0 text-xs font-black" style={{ background: step.color, color: "#fff" }}>
                {step.num}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{step.title}</p>
                <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{step.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}