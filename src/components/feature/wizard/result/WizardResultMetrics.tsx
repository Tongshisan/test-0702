import { useState, useEffect, useRef } from "react";
import { useCountUp } from "@/hooks/useCountUp";
import { checkSolarCapacity } from "@/lib/solarCapacity";

function AnimatedMetric({
  icon,
  label,
  value,
  unit,
  sublabel,
  color,
  delay,
  zone,
}: {
  icon: string;
  label: string;
  value: number;
  unit: string;
  sublabel: string;
  color: string;
  delay: number;
  zone?: "green" | "amber" | "red";
}) {
  const [visible, setVisible] = useState(false);
  const animated = useCountUp(value, 1200, delay);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (hasAnimated.current) {
      setVisible(true);
      return;
    }
    const t = setTimeout(() => {
      setVisible(true);
      hasAnimated.current = true;
    }, delay);
    return () => clearTimeout(t);
  }, [delay]);

  const zoneColors = {
    green: { bg: "rgba(34,197,94,0.06)", border: "rgba(34,197,94,0.2)", accent: "var(--color-success)" },
    amber: { bg: "rgba(249,115,22,0.06)", border: "rgba(249,115,22,0.2)", accent: "var(--color-warning)" },
    red: { bg: "rgba(239,68,68,0.06)", border: "rgba(239,68,68,0.2)", accent: "var(--color-danger)" },
  };
  const z = zone ? zoneColors[zone] : null;

  return (
    <div
      className={`rounded-2xl p-4 md:p-5 transition-all duration-500 ${visible ? "metric-reveal" : "opacity-0"}`}
      style={{
        background: z ? z.bg : "var(--color-card)",
        border: `1px solid ${z ? z.border : "var(--color-border)"}`,
        boxShadow: "var(--shadow-sm)",
      }}
    >
      <div className="flex items-center gap-2 mb-2">
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${color}12` }}>
          <i className={`${icon} text-sm`} style={{ color: z ? z.accent : color }} />
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
          {label}
        </span>
      </div>
      <p className="text-2xl md:text-3xl font-black counter-roll" style={{ color: "var(--color-ink)" }}>
        {animated}
        <span className="text-base md:text-lg font-bold ml-0.5" style={{ color: z ? z.accent : "var(--color-ink-muted)" }}>
          {unit}
        </span>
      </p>
      <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
        {sublabel}
      </p>
    </div>
  );
}

interface WizardResultMetricsProps {
  sizingResult: { batteryAh: number; solarW: number; dailyWh: number; sunHours: number };
  voltage: number;
  days: number;
  displaySolarW: number;
  capacityCheck: ReturnType<typeof checkSolarCapacity>;
  meta: { label: string; color: string } | undefined;
  getMetricZone: (metric: "battery" | "solar" | "daily") => "green" | "amber" | "red";
}

export default function WizardResultMetrics({
  sizingResult,
  voltage,
  days,
  displaySolarW,
  capacityCheck,
  meta,
  getMetricZone,
}: WizardResultMetricsProps) {
  return (
    <div className="grid grid-cols-2 gap-3 md:gap-4 mb-5">
      <AnimatedMetric
        icon="ri-battery-line"
        label="Battery"
        value={sizingResult.batteryAh}
        unit="Ah"
        sublabel={`${(sizingResult.batteryAh * voltage * 0.9 / 1000).toFixed(1)}kWh usable · Runs your loads for ${days} days without sun`}
        color={meta?.color ?? "var(--color-learn)"}
        delay={300}
        zone={getMetricZone("battery")}
      />
      <AnimatedMetric
        icon="ri-sun-line"
        label="Solar Array"
        value={displaySolarW}
        unit="W"
        sublabel={capacityCheck.fits
          ? `Fully recharges in ~${Math.ceil(sizingResult.dailyWh / (displaySolarW * sizingResult.sunHours * 0.8))}h of sun`
          : `Capped — max ${capacityCheck.cappedSolarW}W fits your rig`}
        color="var(--color-build)"
        delay={450}
        zone={getMetricZone("solar")}
      />
    </div>
  );
}