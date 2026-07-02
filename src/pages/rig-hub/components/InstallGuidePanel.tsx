/**
 * InstallGuidePanel — "How to install" contextual guide for each component category
 * Shown inline in the Rig Hub when user clicks "How to install" on a category card
 */

import { useState } from "react";
import { useWatt } from "@/contexts/WattContext";

interface InstallStep {
  step: number;
  title: string;
  detail: string;
  warning?: string;
  tip?: string;
}

interface InstallGuide {
  categoryId: string;
  title: string;
  icon: string;
  color: string;
  estimatedTime: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  tools: string[];
  steps: InstallStep[];
  safetyNotes: string[];
  learnMorePath: string;
}

const INSTALL_GUIDES: Record<string, InstallGuide> = {
  power_storage: {
    categoryId: "power_storage",
    title: "Installing Your Battery Bank",
    icon: "ri-battery-2-charge-line",
    color: "var(--color-success)",
    estimatedTime: "2–4 hours",
    difficulty: "Intermediate",
    tools: ["Torque wrench", "Cable crimper", "Multimeter", "Heat gun", "Safety glasses"],
    steps: [
      { step: 1, title: "Choose your location", detail: "Mount batteries in a ventilated, accessible area. Keep away from heat sources. Secure against movement — batteries are heavy.", tip: "Under the bed or in a dedicated battery box are common van locations." },
      { step: 2, title: "Build the battery box or tray", detail: "Use marine-grade plywood or aluminium. Batteries must not move. Add a lid if in a living space to contain any off-gassing.", warning: "LiFePO4 doesn't off-gas under normal conditions, but lead-acid does — always ventilate." },
      { step: 3, title: "Connect batteries in series/parallel", detail: "Series = higher voltage (12V+12V=24V). Parallel = more capacity (same voltage). Use identical cables of equal length for parallel connections.", tip: "Use the same brand, age, and capacity batteries when connecting in parallel." },
      { step: 4, title: "Install the BMS (if LiFePO4)", detail: "Connect BMS between battery and main bus. Follow manufacturer wiring diagram exactly. Set charge/discharge limits to battery spec.", warning: "Never bypass the BMS. It protects against overcharge, over-discharge, and short circuit." },
      { step: 5, title: "Connect main fuse/breaker", detail: "Install a fuse or breaker within 300mm of the positive battery terminal. Size to the cable, not the load.", tip: "ANL fuse or Class T fuse for high-current systems. MRBF terminal fuse for smaller systems." },
      { step: 6, title: "Label and torque all connections", detail: "Torque all terminals to spec (usually 4–6 Nm for M6 bolts). Apply anti-corrosion spray. Label positive and negative clearly.", warning: "Loose connections cause heat, voltage drop, and fire risk." },
    ],
    safetyNotes: [
      "Always disconnect negative first, reconnect last",
      "Wear safety glasses — batteries can arc",
      "Keep metal tools away from battery terminals",
      "Have a fire extinguisher nearby",
    ],
    learnMorePath: "/learn?topic=battery-installation",
  },
  power_generation: {
    categoryId: "power_generation",
    title: "Mounting Solar Panels",
    icon: "ri-sun-line",
    color: "var(--color-warning)",
    estimatedTime: "3–6 hours",
    difficulty: "Intermediate",
    tools: ["Drill", "Sikaflex 221", "Cable gland", "Multimeter", "Lap sealant"],
    steps: [
      { step: 1, title: "Plan your layout", detail: "Measure your roof. Avoid shading from vents, antennas, or roof bars. Landscape orientation usually fits better on vans.", tip: "Use a cardboard template to test fit before drilling." },
      { step: 2, title: "Mount the brackets", detail: "Use Z-brackets or tilt mounts. Drill into roof ribs, not flat panels. Apply Sikaflex 221 under every bracket foot.", warning: "Never drill into a flat roof panel without a rib — water will pool and leak." },
      { step: 3, title: "Run the cable", detail: "Use a cable entry gland (not a bare hole). Run cable inside the van to avoid UV damage. Use 6mm² cable for runs under 5m.", tip: "Run cable along the roof edge, under trim panels, to keep it hidden." },
      { step: 4, title: "Connect panels in series or parallel", detail: "Series = higher voltage (better for MPPT). Parallel = more current (better for PWM). Check your MPPT's max input voltage before wiring series.", warning: "Series-connected panels can exceed 100V — treat as mains voltage." },
      { step: 5, title: "Seal all penetrations", detail: "Apply Sikaflex 221 or lap sealant around every cable gland and bracket. Check from inside for daylight.", warning: "A single unsealed hole can cause thousands in water damage." },
    ],
    safetyNotes: [
      "Cover panels with cardboard while wiring — they generate power in any light",
      "Check polarity before connecting to MPPT",
      "Use UV-rated cable for any exposed runs",
    ],
    learnMorePath: "/learn?topic=solar-installation",
  },
  solar_charging: {
    categoryId: "solar_charging",
    title: "Installing Your MPPT Controller",
    icon: "ri-cpu-line",
    color: "var(--color-warning)",
    estimatedTime: "1–2 hours",
    difficulty: "Beginner",
    tools: ["Screwdriver", "Multimeter", "Cable crimper", "Fuse holder"],
    steps: [
      { step: 1, title: "Mount the MPPT", detail: "Mount vertically on a solid surface with 10cm clearance above and below for airflow. Keep away from heat sources.", tip: "Victron SmartSolar can be mounted near the battery for short cable runs." },
      { step: 2, title: "Connect battery first", detail: "Always connect battery to MPPT before solar. This powers the MPPT and sets the voltage reference.", warning: "Connecting solar first can damage some MPPT controllers." },
      { step: 3, title: "Fuse the battery connection", detail: "Install a fuse within 300mm of the battery positive terminal. Size to the MPPT's max charge current (e.g. 40A MPPT = 40A fuse).", tip: "Use an ANL fuse or blade fuse holder rated for DC." },
      { step: 4, title: "Connect solar panels", detail: "Check panel open-circuit voltage (Voc) is within MPPT's max PV input. Connect positive then negative. MPPT will start tracking automatically.", warning: "Cover panels before connecting. Voc can be 20–30% higher than Vmp." },
      { step: 5, title: "Configure settings", detail: "Set battery type (LiFePO4, AGM, etc.) and capacity. Set absorption and float voltages to battery manufacturer spec.", tip: "Use the Victron Connect app for Victron MPPTs — much easier than the display." },
    ],
    safetyNotes: [
      "Always connect battery before solar",
      "Check Voc doesn't exceed MPPT max input",
      "Use MC4 connectors — don't use bare wire",
    ],
    learnMorePath: "/learn?topic=mppt-setup",
  },
  dc_charging: {
    categoryId: "dc_charging",
    title: "Installing a DC-DC Charger",
    icon: "ri-car-line",
    color: "#38bdf8",
    estimatedTime: "2–4 hours",
    difficulty: "Intermediate",
    tools: ["Drill", "Cable crimper", "Multimeter", "Fuse holders", "Heat shrink"],
    steps: [
      { step: 1, title: "Locate the DC-DC charger", detail: "Mount near the leisure battery. Keep cable runs short. Ensure ventilation — DC-DC chargers generate heat.", tip: "Renogy and Victron Orion are popular choices. Isolated models are safer for modern vehicles." },
      { step: 2, title: "Run cable from starter battery", detail: "Run a dedicated cable from the starter battery positive terminal. Use 6mm² for up to 20A, 10mm² for up to 40A. Fuse within 300mm of starter battery.", warning: "Use an isolated DC-DC charger on vehicles with smart alternators (Euro 5/6 engines)." },
      { step: 3, title: "Connect to leisure battery", detail: "Connect output to leisure battery positive via a fuse. Connect both negatives to a common ground point.", tip: "Use the same cable size on input and output." },
      { step: 4, title: "Wire the ignition sense (optional)", detail: "Connect the remote/ignition wire to a switched 12V source. This starts charging when the engine is running and stops when off.", warning: "Without ignition sense, the DC-DC will drain your starter battery when parked." },
      { step: 5, title: "Test and configure", detail: "Start the engine and verify charging current with a multimeter. Set output voltage to match your battery type.", tip: "LiFePO4 needs 14.2–14.6V absorption. Check your battery spec sheet." },
    ],
    safetyNotes: [
      "Fuse both input and output cables",
      "Use isolated DC-DC on modern vehicles",
      "Never connect to a running engine without fuses in place",
    ],
    learnMorePath: "/learn?topic=dcdc-charging",
  },
  power_conversion: {
    categoryId: "power_conversion",
    title: "Installing an Inverter or Inverter-Charger",
    icon: "ri-flashlight-line",
    color: "var(--color-warning)",
    estimatedTime: "2–5 hours",
    difficulty: "Advanced",
    tools: ["Torque wrench", "Cable crimper", "Multimeter", "ANL fuse holder", "Safety glasses"],
    steps: [
      { step: 1, title: "Size your cables", detail: "Inverter cables must handle peak current. A 2000W inverter at 12V draws 167A peak. Use 70mm² cable for runs under 1m, 95mm² for longer.", warning: "Undersized cables are a fire hazard. When in doubt, go bigger." },
      { step: 2, title: "Mount the inverter", detail: "Mount close to the battery to minimise cable length. Ensure ventilation — inverters get hot. Mount on a solid surface.", tip: "Every extra metre of cable adds resistance and voltage drop." },
      { step: 3, title: "Install ANL fuse", detail: "Install an ANL fuse within 300mm of the battery positive. Size to 125% of max inverter current. For 2000W at 12V: 167A × 1.25 = 208A → use 250A ANL.", warning: "This is the most critical safety component. Never skip it." },
      { step: 4, title: "Connect battery cables", detail: "Connect negative first when testing, positive last. Torque all connections to spec. Use copper lugs crimped with a proper tool.", tip: "Tin the lugs if in a marine environment." },
      { step: 5, title: "Wire AC output", detail: "For inverter-chargers, wire AC input (shore power) and AC output (loads) to the transfer switch. Follow manufacturer wiring diagram exactly.", warning: "AC wiring must comply with local electrical codes. Consider a licensed electrician for AC work." },
      { step: 6, title: "Configure and test", detail: "Set battery type, low voltage cutoff, and charge settings. Test with a small load first, then progressively larger loads.", tip: "Check for voltage drop under load — should be less than 0.5V." },
    ],
    safetyNotes: [
      "AC wiring may require a licensed electrician",
      "Always fuse within 300mm of battery",
      "Never run inverter with battery disconnected",
      "Ensure adequate ventilation — inverters generate significant heat",
    ],
    learnMorePath: "/learn?topic=inverter-installation",
  },
  power_distribution: {
    categoryId: "power_distribution",
    title: "Wiring Your Distribution System",
    icon: "ri-node-tree",
    color: "#6b7280",
    estimatedTime: "4–8 hours",
    difficulty: "Advanced",
    tools: ["Crimper", "Wire stripper", "Multimeter", "Fuse block", "Busbars", "Heat shrink"],
    steps: [
      { step: 1, title: "Plan your busbar layout", detail: "Positive busbar connects all positive sources and loads. Negative busbar (or chassis ground) connects all negatives. Keep them close together.", tip: "A dedicated negative busbar is safer and cleaner than chassis grounding in a van." },
      { step: 2, title: "Install fuse block", detail: "Mount a fuse block for all DC loads. Each circuit needs its own fuse sized to the cable, not the load.", warning: "Never share a fuse between two circuits." },
      { step: 3, title: "Size each circuit cable", detail: "Use the cable sizing calculator. Rule of thumb: 1mm² per 5A for short runs. Always fuse at the source end.", tip: "Use tinned marine wire in wet environments." },
      { step: 4, title: "Label every wire", detail: "Label both ends of every wire with circuit name and polarity. Use heat-shrink labels or cable markers.", tip: "You'll thank yourself when troubleshooting at 11pm in the rain." },
      { step: 5, title: "Test each circuit", detail: "Test continuity and voltage at each load before connecting. Check for voltage drop under load.", warning: "A voltage drop over 3% indicates undersized cable or a bad connection." },
    ],
    safetyNotes: [
      "Every circuit needs its own fuse",
      "Use correct cable size for each circuit",
      "Label everything — both ends",
    ],
    learnMorePath: "/cable-checker",
  },
  monitoring: {
    categoryId: "monitoring",
    title: "Installing a Battery Monitor",
    icon: "ri-dashboard-3-line",
    color: "#8b5cf6",
    estimatedTime: "1–2 hours",
    difficulty: "Beginner",
    tools: ["Screwdriver", "Multimeter", "Drill (for display mount)"],
    steps: [
      { step: 1, title: "Install the shunt", detail: "The shunt goes in the negative cable between the battery negative and everything else. All negative current flows through it.", warning: "Only the battery negative connects to the battery side of the shunt. All other negatives connect to the load side." },
      { step: 2, title: "Mount the display", detail: "Mount the display where you can see it easily. Run the sense wire from shunt to display.", tip: "Victron BMV-712 has Bluetooth — you can monitor from your phone." },
      { step: 3, title: "Configure battery capacity", detail: "Set the battery capacity in Ah. Set the Peukert exponent (1.05 for LiFePO4, 1.25 for AGM). Set charged voltage and tail current.", tip: "Correct configuration is critical for accurate SOC readings." },
      { step: 4, title: "Synchronise the monitor", detail: "Fully charge the battery, then let the monitor synchronise to 100%. This calibrates the SOC reading.", tip: "Do this every few months to maintain accuracy." },
    ],
    safetyNotes: [
      "Shunt must be in the negative cable only",
      "All negatives must connect to the load side of the shunt",
    ],
    learnMorePath: "/learn?topic=battery-monitoring",
  },
};

interface Props {
  categoryId: string;
  onClose: () => void;
  onAskWatt?: (question: string) => void;
}

export default function InstallGuidePanel({ categoryId, onClose, onAskWatt }: Props) {
  const guide = INSTALL_GUIDES[categoryId];
  const [expandedStep, setExpandedStep] = useState<number | null>(null);
  const { openWatt } = useWatt();

  if (!guide) {
    return (
      <div className="p-6 text-center">
        <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>No install guide available for this component yet.</p>
        <button onClick={onClose} className="mt-3 text-xs font-semibold cursor-pointer" style={{ color: "var(--color-build)" }}>Close</button>
      </div>
    );
  }

  const difficultyColor = { Beginner: "#22c55e", Intermediate: "#f97316", Advanced: "#ef4444" }[guide.difficulty];

  const handleAskWatt = (question: string) => {
    if (onAskWatt) {
      onAskWatt(question);
    } else {
      openWatt({ question, page: "rig-hub-install-guide" });
    }
    onClose();
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between p-5 border-b flex-shrink-0" style={{ borderColor: "#e0dbd0" }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: `${guide.color}15` }}>
            <i className={`${guide.icon} text-lg`} style={{ color: guide.color }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{guide.title}</p>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${difficultyColor}15`, color: difficultyColor }}>{guide.difficulty}</span>
              <span className="text-[10px]" style={{ color: "#a0b0a4" }}><i className="ri-time-line mr-0.5" />{guide.estimatedTime}</span>
            </div>
          </div>
        </div>
        <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#a0b0a4" }}>
          <i className="ri-close-line text-sm" />
        </button>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {/* Tools needed */}
        <div className="rounded-xl p-3 border" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "#a0a89e" }}>Tools Needed</p>
          <div className="flex flex-wrap gap-1.5">
            {guide.tools.map((tool) => (
              <span key={tool} className="text-[10px] font-semibold px-2 py-1 rounded-lg" style={{ background: "#f0ece4", color: "#6b7c6e" }}>
                {tool}
              </span>
            ))}
          </div>
        </div>

        {/* Steps */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>Installation Steps</p>
          <div className="space-y-2">
            {guide.steps.map((step) => (
              <div key={step.step} className="rounded-xl border overflow-hidden" style={{ borderColor: "#e8e3da" }}>
                <button
                  onClick={() => setExpandedStep(expandedStep === step.step ? null : step.step)}
                  className="w-full flex items-center gap-3 p-3 text-left cursor-pointer"
                  style={{ background: expandedStep === step.step ? `${guide.color}06` : "#fff" }}
                >
                  <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0 text-[10px] font-black" style={{ background: `${guide.color}15`, color: guide.color }}>
                    {step.step}
                  </div>
                  <p className="flex-1 text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{step.title}</p>
                  <i className={expandedStep === step.step ? "ri-arrow-up-s-line text-sm" : "ri-arrow-down-s-line text-sm"} style={{ color: "#a0b0a4" }} />
                </button>
                {expandedStep === step.step && (
                  <div className="px-4 pb-4 space-y-2" style={{ background: `${guide.color}04` }}>
                    <p className="text-xs leading-relaxed" style={{ color: "#4a5c4e" }}>{step.detail}</p>
                    {step.warning && (
                      <div className="flex items-start gap-2 p-2.5 rounded-lg" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 15%, transparent)" }}>
                        <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
                        <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-danger)" }}>{step.warning}</p>
                      </div>
                    )}
                    {step.tip && (
                      <div className="flex items-start gap-2 p-2.5 rounded-lg" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 15%, transparent)" }}>
                        <i className="ri-lightbulb-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-success)" }} />
                        <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-success)" }}>{step.tip}</p>
                      </div>
                    )}
                    <button
                      onClick={() => handleAskWatt(`I'm on step ${step.step} of installing my ${guide.title.toLowerCase()}: "${step.title}". ${step.detail.slice(0, 80)}... Can you help me with this?`)}
                      className="flex items-center gap-1.5 text-[10px] font-bold cursor-pointer mt-1"
                      style={{ color: "var(--color-build)" }}
                    >
                      <i className="ri-robot-line text-xs" />Ask Watt about this step
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Safety notes */}
        <div className="rounded-xl p-3 border" style={{ background: "color-mix(in srgb, var(--color-danger) 4%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 15%, transparent)" }}>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--color-danger)" }}>
            <i className="ri-shield-check-line mr-1" />Safety Notes
          </p>
          <ul className="space-y-1">
            {guide.safetyNotes.map((note, i) => (
              <li key={i} className="flex items-start gap-2 text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                <i className="ri-checkbox-circle-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
                {note}
              </li>
            ))}
          </ul>
        </div>

        {/* Ask Watt CTA */}
        <button
          onClick={() => handleAskWatt(`I'm about to install my ${guide.title.toLowerCase()}. What are the most important things I should know before I start?`)}
          className="w-full flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-all"
          style={{ background: "color-mix(in srgb, #0000.02)", borderColor: "var(--color-build)", borderStyle: "dashed" }}
        >
          <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
            <i className="ri-robot-line text-lg" style={{ color: "var(--color-build)" }} />
          </div>
          <div className="flex-1 text-left">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Ask Watt for personalised advice</p>
            <p className="text-[10px]" style={{ color: "#a0b0a4" }}>Watt knows your system specs and can give specific guidance</p>
          </div>
          <i className="ri-arrow-right-line text-sm" style={{ color: "var(--color-build)" }} />
        </button>
      </div>
    </div>
  );
}
