import { useState, useEffect } from "react";

interface ComponentSearchAnimationProps {
  /** Optional override text. If not provided, cycles through default phases. */
  phaseTexts?: string[];
  /** Duration between phase changes in ms. Default: 1800 */
  phaseDuration?: number;
  /** Optional brand context for personalized text */
  brandName?: string;
  /** Optional system type for personalized text */
  systemType?: string;
  /** Optional voltage for personalized text */
  voltage?: number;
  /** Optional callback when all phases have cycled once */
  onCycleComplete?: () => void;
}

const DEFAULT_PHASES = [
  "Analysing your rig profile...",
  "Searching solar panels...",
  "Checking battery compatibility...",
  "Matching charge controllers...",
  "Sizing the inverter...",
  "Checking DC-DC options...",
  "Verifying monitoring setup...",
  "Running compatibility checks...",
  "Building your recommendation...",
];

export const TRIP_PHASES = [
  "Analysing your route...",
  "Searching campsite database...",
  "Checking solar exposure...",
  "Matching free campsites...",
  "Calculating drive times...",
  "Checking weather patterns...",
  "Building your itinerary...",
];

const COMPONENT_ICONS = [
  { icon: "ri-sun-line", label: "Solar" },
  { icon: "ri-battery-2-charge-line", label: "Battery" },
  { icon: "ri-cpu-line", label: "MPPT" },
  { icon: "ri-flashlight-line", label: "Inverter" },
  { icon: "ri-car-line", label: "DC-DC" },
  { icon: "ri-dashboard-line", label: "Monitor" },
  { icon: "ri-plug-2-line", label: "Shore" },
  { icon: "ri-battery-charge-line", label: "BMS" },
];

export function useComponentSearchAnimation(
  isActive: boolean,
  options: {
    phaseTexts?: string[];
    phaseDuration?: number;
    brandName?: string;
    systemType?: string;
    voltage?: number;
    onCycleComplete?: () => void;
  } = {}
) {
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [cycleCount, setCycleCount] = useState(0);
  const [activeIcon, setActiveIcon] = useState(0);

  const { phaseTexts: texts, phaseDuration = 1800, onCycleComplete } = options;
  const phases = texts ?? DEFAULT_PHASES;

  useEffect(() => {
    if (!isActive) {
      setPhaseIndex(0);
      setCycleCount(0);
      setActiveIcon(0);
      return;
    }

    const interval = setInterval(() => {
      setPhaseIndex((prev) => {
        const next = (prev + 1) % phases.length;
        if (next === 0 && onCycleComplete) {
          setCycleCount((c) => c + 1);
          onCycleComplete();
        }
        return next;
      });
      setActiveIcon((prev) => (prev + 1) % COMPONENT_ICONS.length);
    }, phaseDuration);

    return () => clearInterval(interval);
  }, [isActive, phases.length, phaseDuration, onCycleComplete]);

  return {
    phaseText: phases[phaseIndex] ?? phases[0],
    phaseIndex,
    activeIcon,
    progress: ((phaseIndex + 1) / phases.length) * 100,
  };
}

export default function ComponentSearchAnimation({
  phaseTexts,
  phaseDuration = 1800,
  brandName,
  systemType,
  voltage,
  onCycleComplete,
}: ComponentSearchAnimationProps) {
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [activeIcon, setActiveIcon] = useState(0);
  const [scanAngle, setScanAngle] = useState(0);

  const phases = phaseTexts ?? DEFAULT_PHASES;

  useEffect(() => {
    const interval = setInterval(() => {
      setPhaseIndex((prev) => {
        const next = (prev + 1) % phases.length;
        if (next === 0) onCycleComplete?.();
        return next;
      });
      setActiveIcon((prev) => (prev + 1) % COMPONENT_ICONS.length);
    }, phaseDuration);

    return () => clearInterval(interval);
  }, [phases.length, phaseDuration, onCycleComplete]);

  useEffect(() => {
    const anim = setInterval(() => {
      setScanAngle((prev) => (prev + 8) % 360);
    }, 50);
    return () => clearInterval(anim);
  }, []);

  const currentPhase = phases[phaseIndex] ?? phases[0];

  return (
    <div className="flex flex-col items-center gap-5 py-8" style={{ minHeight: 280 }}>
      {/* Radar / scanner ring */}
      <div className="relative w-20 h-20 flex items-center justify-center">
        {/* Outer ring */}
        <div className="absolute inset-0 rounded-full border-2" style={{ borderColor: "color-mix(in srgb, var(--color-warning) 15%, transparent)" }} />
        {/* Spinning arc */}
        <div
          className="absolute inset-0 rounded-full"
          style={{
            border: "2px solid transparent",
            borderTopColor: "var(--color-warning)",
            transform: `rotate(${scanAngle}deg)`,
            transition: "none",
          }}
        />
        {/* Center icon */}
        <div className="absolute inset-2 flex items-center justify-center">
          <div className="w-12 h-12 flex items-center justify-center rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
            <i className={`${COMPONENT_ICONS[activeIcon]?.icon ?? "ri-sparkling-2-line"} text-lg`} style={{ color: "var(--color-warning)" }} />
          </div>
        </div>
        {/* Orbiting dots */}
        {COMPONENT_ICONS.map((item, i) => {
          const angle = ((i / COMPONENT_ICONS.length) * 360 + scanAngle * 0.5) * (Math.PI / 180);
          const r = 36;
          const x = Math.cos(angle) * r;
          const y = Math.sin(angle) * r;
          const isActive = i === activeIcon;
          return (
            <div
              key={item.label}
              className="absolute w-6 h-6 flex items-center justify-center rounded-full transition-all duration-300"
              style={{
                transform: `translate(${x}px, ${y}px)`,
                background: isActive ? "color-mix(in srgb, var(--color-warning) 20%, transparent)" : "color-mix(in srgb, var(--color-ink-faint) 8%, transparent)",
                opacity: isActive ? 1 : 0.5,
                scale: isActive ? "1.2" : "1",
              }}
            >
              <i className={`${item.icon} text-[10px]`} style={{ color: isActive ? "var(--color-warning)" : "var(--color-ink-faint)" }} />
            </div>
          );
        })}
      </div>

      {/* Phase text */}
      <div className="text-center">
        <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>
          {currentPhase}
        </p>
        {(brandName || systemType || voltage) && (
          <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
            {voltage ? `${voltage}V ` : ""}
            {systemType ? SYSTEM_TYPE_LABELS[systemType] ?? systemType : ""}
            {brandName ? ` \u00b7 ${brandName}` : ""}
          </p>
        )}
      </div>

      {/* Component grid showing search progress */}
      <div className="grid grid-cols-4 gap-2 max-w-xs">
        {COMPONENT_ICONS.map((item, i) => {
          const isDone = i <= activeIcon;
          const isCurrent = i === activeIcon;
          return (
            <div
              key={item.label}
              className="flex flex-col items-center gap-1 p-2 rounded-lg border transition-all duration-300"
              style={{
                background: isCurrent ? "color-mix(in srgb, var(--color-warning) 8%, transparent)" : "var(--color-surface-alt)",
                borderColor: isCurrent ? "var(--color-warning)" : isDone ? "color-mix(in srgb, var(--color-success) 30%, var(--color-border))" : "var(--color-border)",
              }}
            >
              <i className={`${item.icon} text-[10px]`} style={{ color: isCurrent ? "var(--color-warning)" : isDone ? "var(--color-success)" : "var(--color-ink-faint)" }} />
              <span className="text-[8px] font-bold" style={{ color: isCurrent ? "var(--color-warning)" : isDone ? "var(--color-success)" : "var(--color-ink-faint)" }}>
                {isCurrent ? "Checking..." : isDone ? "Done" : "Pending"}
              </span>
            </div>
          );
        })}
      </div>

      {/* Progress bar */}
      <div className="w-48 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{
            width: `${((phaseIndex + 1) / phases.length) * 100}%`,
            background: "var(--color-warning)",
          }}
        />
      </div>
    </div>
  );
}

const SYSTEM_TYPE_LABELS: Record<string, string> = {
  van: "Van",
  rv: "RV",
  truck: "Truck",
  rooftop_tent: "Rooftop Tent",
  cabin: "Cabin",
  marine: "Boat",
  skoolie: "Skoolie",
  caravan: "Caravan",
  camper_trailer: "Camper Trailer",
};