import { useMemo } from "react";
import type { LiveReading } from "@/hooks/useLiveMonitoring";

interface Props {
  reading: LiveReading | null;
}

function NodeDot({
  icon,
  value,
  label,
  color,
  glow,
}: {
  icon: string;
  value: string;
  label: string;
  color: string;
  glow?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-1 min-w-[64px]">
      <div
        className="w-11 h-11 flex items-center justify-center rounded-full transition-all"
        style={{
          background: `oklch(var(--foreground-500) / 0.06)`,
          border: `2px solid ${color}`,
          boxShadow: glow
            ? `0 0 14px ${color.replace("oklch(", "oklch(").replace(")", " / 0.25)")}`
            : "none",
        }}
      >
        <i className={`${icon} text-sm`} style={{ color }} />
      </div>
      <span className="text-xs font-extrabold" style={{ color: "oklch(var(--foreground-950))" }}>
        {value}
      </span>
      <span className="text-[9px] font-bold" style={{ color: "oklch(var(--foreground-500) / 0.5)" }}>
        {label}
      </span>
    </div>
  );
}

function FlowDash({ color, active }: { color: string; active: boolean }) {
  return (
    <div className="flex items-center gap-0.5 px-1">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="w-1 h-0.5 rounded-full"
          style={{
            background: active
              ? color
              : "oklch(var(--foreground-500) / 0.1)",
            opacity: active ? 0.6 + (i % 2) * 0.2 : 0.3,
            animation: active
              ? `pulseDash 1.2s ease-in-out ${i * 0.15}s infinite`
              : "none",
          }}
        />
      ))}
    </div>
  );
}

export default function LivePowerFlowStrip({ reading }: Props) {
  const nodes = useMemo(() => {
    if (!reading) return null;

    const soc = reading.soc_percent;
    const pv = reading.pv_power_w;
    const battW = reading.battery_power_w;
    const acW = reading.ac_load_w;
    const v = reading.battery_voltage;
    const current = reading.battery_current;

    const socColor =
      soc != null && soc < 20
        ? "oklch(var(--danger-500))"
        : soc != null && soc < 40
        ? "oklch(var(--warning-500))"
        : "oklch(var(--success-500))";

    const pvColor =
      pv != null && pv > 0
        ? "oklch(var(--warning-500))"
        : "oklch(var(--foreground-500) / 0.25)";

    const battColor =
      battW != null && battW < 0
        ? "oklch(var(--danger-500))"
        : battW != null && battW > 0
        ? "oklch(var(--success-500))"
        : "oklch(var(--foreground-500) / 0.25)";

    const acColor =
      acW != null && acW > 0
        ? "oklch(var(--secondary-500))"
        : "oklch(var(--foreground-500) / 0.25)";

    const vColor =
      v != null
        ? v < 12.0
          ? "oklch(var(--danger-500))"
          : "oklch(var(--accent-500))"
        : "oklch(var(--foreground-500) / 0.25)";

    return {
      soc: {
        icon: "ri-battery-2-charge-line",
        value: soc != null ? `${Math.round(soc)}%` : "—",
        label: "SOC",
        color: socColor,
        glow: soc != null && soc < 30,
      },
      pv: {
        icon: "ri-sun-line",
        value: pv != null ? `${Math.round(pv)}W` : "—",
        label: "Solar",
        color: pvColor,
        glow: pv != null && pv > 0,
      },
      batt: {
        icon: "ri-battery-charge-line",
        value: battW != null ? `${battW > 0 ? "+" : ""}${Math.round(battW)}W` : "—",
        label: "Battery",
        color: battColor,
        glow: battW != null && Math.abs(battW) > 50,
      },
      ac: {
        icon: "ri-plug-2-line",
        value: acW != null ? `${Math.round(acW)}W` : "—",
        label: "AC Load",
        color: acColor,
        glow: acW != null && acW > 100,
      },
      v: {
        icon: "ri-flashlight-line",
        value: v != null ? `${v.toFixed(1)}V` : "—",
        label: "Voltage",
        color: vColor,
        glow: v != null && v < 12.0,
      },
      current: {
        icon: "ri-arrow-up-down-line",
        value: current != null ? `${current > 0 ? "+" : ""}${current.toFixed(1)}A` : "—",
        label: "Current",
        color: current != null && current < 0 ? "oklch(var(--danger-500))" : "oklch(var(--success-500))",
        glow: current != null && Math.abs(current) > 5,
      },
    };
  }, [reading]);

  if (!nodes || !reading) return null;

  return (
    <div
      className="rounded-2xl border p-4"
      style={{
        background: "oklch(var(--background-50))",
        borderColor: "oklch(var(--foreground-500) / 0.08)",
      }}
    >
      <style>{`
        @keyframes pulseDash {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 0.9; }
        }
      `}</style>

      <div className="flex items-center gap-1 mb-3">
        <div
          className="w-6 h-6 flex items-center justify-center rounded-lg"
          style={{ background: "oklch(var(--success-500) / 0.1)" }}
        >
          <i className="ri-pulse-line text-[10px]" style={{ color: "oklch(var(--success-500))" }} />
        </div>
        <span className="text-[10px] font-bold" style={{ color: "oklch(var(--foreground-600))" }}>
          Live Power Flow
        </span>
        <span className="text-[9px] ml-auto" style={{ color: "oklch(var(--foreground-500) / 0.4)" }}>
          {reading.is_live ? "Real-time" : "Last reading"}
        </span>
      </div>

      {/* Horizontal strip: Solar → Battery → AC with voltage + current context */}
      <div className="flex items-center justify-center flex-wrap gap-y-3">
        {/* Solar source */}
        <NodeDot {...nodes.pv} />
        <FlowDash color={nodes.pv.color} active={nodes.pv.glow ?? false} />

        {/* Battery center */}
        <NodeDot {...nodes.soc} />
        <FlowDash color={nodes.batt.color} active={nodes.batt.glow ?? false} />

        {/* AC load */}
        <NodeDot {...nodes.ac} />

        {/* Vertical divider */}
        <div
          className="hidden sm:block w-px h-10 mx-3"
          style={{ background: "oklch(var(--foreground-500) / 0.08)" }}
        />

        {/* Context nodes: voltage + current */}
        <NodeDot {...nodes.v} />
        <NodeDot {...nodes.current} />
      </div>
    </div>
  );
}