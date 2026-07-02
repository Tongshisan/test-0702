import { useState, useEffect } from "react";
import { checkSolarCapacity } from "@/lib/solarCapacity";
import { cm } from "../wizardUtils";

interface SystemDiagramProps {
  solarW: number;
  batteryAh: number;
  dailyWh: number;
  voltage: number;
  systemType: string;
}

export default function SystemDiagram({
  solarW,
  batteryAh,
  dailyWh,
  voltage,
  systemType,
}: SystemDiagramProps) {
  const [showFlow, setShowFlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShowFlow(true), 600);
    return () => clearTimeout(t);
  }, []);

  const capacityCheck = checkSolarCapacity(systemType, solarW);
  const displaySolarW = capacityCheck.cappedSolarW;

  const steps = [
    { icon: "ri-sun-line", label: "Solar", value: `${displaySolarW}W`, color: "var(--color-warning)", delay: 0 },
    { icon: "ri-flashlight-line", label: "MPPT", value: "Charge", color: "#c8860a", delay: 200 },
    { icon: "ri-battery-line", label: "Battery", value: `${batteryAh}Ah`, color: "var(--color-success)", delay: 400 },
    { icon: "ri-plug-line", label: "Inverter", value: `${voltage}V`, color: "#5a7a96", delay: 600 },
  ];

  return (
    <div className="rounded-2xl p-4 md:p-5 mb-5" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", boxShadow: "var(--shadow-sm)" }}>
      <div className="flex items-center justify-between mb-4">
        <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
          Your system flow
        </p>
        {!capacityCheck.fits && (
          <span
            className="text-[9px] font-bold px-2 py-0.5 rounded-full"
            style={{ background: cm("var(--color-warning)", 10), color: "var(--color-warning)" }}
          >
            Capped at {displaySolarW}W
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-1 md:gap-2">
        {steps.map((step, i) => (
          <div key={step.label} className="flex items-center gap-1 md:gap-2 flex-1">
            <div
              className={`flex-1 flex flex-col items-center gap-1.5 p-2 md:p-3 rounded-xl transition-all duration-500 ${showFlow ? "metric-reveal" : "opacity-0"}`}
              style={{
                background: `${step.color}08`,
                border: `1px solid ${step.color}20`,
                animationDelay: `${step.delay}ms`,
                minWidth: 0,
              }}
            >
              <div className="w-8 h-8 md:w-10 md:h-10 flex items-center justify-center rounded-lg" style={{ background: `${step.color}15` }}>
                <i className={`${step.icon} text-sm md:text-base`} style={{ color: step.color }} />
              </div>
              <span className="text-[9px] md:text-[10px] font-bold uppercase tracking-wider text-center" style={{ color: step.color }}>
                {step.label}
              </span>
              <span className="text-xs md:text-sm font-black text-center truncate w-full" style={{ color: "var(--color-ink)" }}>
                {step.value}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div className="flex flex-col items-center gap-0.5 flex-shrink-0">
                <div className="w-3 md:w-4 h-px" style={{ background: "var(--color-border)" }} />
                {showFlow && (
                  <div
                    className="w-1.5 h-1.5 rounded-full"
                    style={{
                      background: steps[i + 1].color,
                      animation: `flowParticle 1.2s ease-in-out ${step.delay + 300}ms both infinite`,
                    }}
                  />
                )}
                <div className="w-3 md:w-4 h-px" style={{ background: "var(--color-border)" }} />
              </div>
            )}
          </div>
        ))}
      </div>
      <p className="text-[10px] mt-3 text-center" style={{ color: "var(--color-ink-faint)" }}>
        {dailyWh >= 1000 ? `${(dailyWh / 1000).toFixed(1)}kWh` : `${dailyWh}Wh`} daily energy · Sized for {steps[0].value} peak harvest
        {!capacityCheck.fits && (
          <span style={{ color: "var(--color-warning)" }}> · Roof limit applied</span>
        )}
      </p>
    </div>
  );
}