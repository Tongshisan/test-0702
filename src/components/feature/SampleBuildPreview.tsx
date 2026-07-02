/**
 * SampleBuildPreview — Realistic guest rig for sidebar panels
 * Shows a 24V Sprinter build so guests can see compatibility scores,
 * solar coverage, and system references without having their own rig.
 */

import { Link } from "react-router-dom";
import { SYSTEM_TYPE_META } from "@/lib/systemData";

export interface SampleBuildData {
  name: string;
  type: string;
  voltage: number;
  chemistry: string;
  batteryAh: number;
  batteryQty: number;
  solarWatts: number;
  solarQty: number;
  mppt: string;
  inverter: string;
  location: string;
  sunHours: number;
  autonomyDays: number;
  buildStatus: string;
}

export const DEFAULT_SAMPLE_BUILD: SampleBuildData = {
  name: "Sample Sprinter Rig",
  type: "van",
  voltage: 24,
  chemistry: "LiFePO4",
  batteryAh: 200,
  batteryQty: 1,
  solarWatts: 350,
  solarQty: 2,
  mppt: "Victron SmartSolar 100/30",
  inverter: "Victron Phoenix 24/1200",
  location: "Melbourne, VIC",
  sunHours: 5.2,
  autonomyDays: 2,
  buildStatus: "planning",
};

interface SampleBuildPreviewProps {
  build?: SampleBuildData;
  contextLabel?: string;   // e.g. "Compatibility scores based on"
  showCTA?: boolean;
}

export default function SampleBuildPreview({
  build = DEFAULT_SAMPLE_BUILD,
  contextLabel = "Compatibility scores based on",
  showCTA = true,
}: SampleBuildPreviewProps) {
  const meta = SYSTEM_TYPE_META[build.type as keyof typeof SYSTEM_TYPE_META] ?? SYSTEM_TYPE_META.van;
  const totalBatteryAh = build.batteryAh * build.batteryQty;
  const totalSolarW = build.solarWatts * build.solarQty;
  const usableWh = totalBatteryAh * build.voltage * 0.9; // LiFePO4

  return (
    <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
      {/* Header */}
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${meta.color}12` }}>
          <i className={`${meta.icon} text-xs`} style={{ color: meta.color }} />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{build.name}</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {build.voltage}V · {build.chemistry} · {meta.label}
          </p>
        </div>
      </div>

      {/* Specs */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="rounded-lg p-2" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
          <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Battery</p>
          <p className="text-xs font-black" style={{ color: "var(--color-ink)" }}>{totalBatteryAh}Ah</p>
        </div>
        <div className="rounded-lg p-2" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
          <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Solar</p>
          <p className="text-xs font-black" style={{ color: "var(--color-ink)" }}>{totalSolarW}W</p>
        </div>
        <div className="rounded-lg p-2" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
          <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Location</p>
          <p className="text-xs font-black truncate" style={{ color: "var(--color-ink)" }}>{build.location}</p>
        </div>
        <div className="rounded-lg p-2" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
          <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Usable</p>
          <p className="text-xs font-black" style={{ color: "var(--color-ink)" }}>{Math.round(usableWh / 1000)}kWh</p>
        </div>
      </div>

      {/* MPPT + Inverter */}
      <div className="flex flex-col gap-1 mb-3">
        <div className="flex items-center gap-2">
          <i className="ri-cpu-line text-[10px]" style={{ color: "var(--color-build)" }} />
          <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{build.mppt}</span>
        </div>
        <div className="flex items-center gap-2">
          <i className="ri-flashlight-line text-[10px]" style={{ color: "#f97316" }} />
          <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{build.inverter}</span>
        </div>
      </div>

      {/* Context */}
      <div className="flex items-start gap-2 mb-3 px-2 py-2 rounded-lg" style={{ background: "var(--color-learn-08)" }}>
        <i className="ri-information-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-learn)" }} />
        <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          {contextLabel} this sample rig. <Link to="/new-rig" className="font-bold underline" style={{ color: "var(--color-learn)" }}>Set up your rig</Link> to see personalised scores.
        </p>
      </div>

      {/* CTA */}
      {showCTA && (
        <Link
          to="/new-rig"
          className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
          style={{ background: "var(--color-learn)" }}
        >
          <i className="ri-tools-line" />
          Set Up Your Rig
        </Link>
      )}
    </div>
  );
}