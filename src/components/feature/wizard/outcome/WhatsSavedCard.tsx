/**
 * WhatsSavedCard — shows what gets saved to the rig and refinement hints.
 */
import { useState } from "react";
import { type SeasonKey } from "@/lib/seasonDetect";
import { type QuickLoad } from "@/lib/rigTypeConfig";
import { checkSolarCapacity } from "@/lib/solarCapacity";
import type { HaveType } from "@/pages/new-rig/components/HaveSelector";

interface SizingResult {
  batteryAh: number;
  solarW: number;
  dailyWh: number;
  sunHours: number;
}

interface WhatsSavedCardProps {
  sizingResult: SizingResult;
  voltage: number;
  systemType: string;
  selectedRegion: { label: string; id: string } | null;
  selectedSeasons: SeasonKey[];
  activeLoads: QuickLoad[];
  savedSystemId: string | null;
  onNavigate: (path: string) => void;
  haveType?: HaveType | null;
}

export default function WhatsSavedCard({
  sizingResult,
  voltage,
  systemType: _systemType,
  selectedRegion,
  selectedSeasons,
  activeLoads,
  savedSystemId,
  onNavigate,
  haveType,
}: WhatsSavedCardProps) {
  const [expanded, setExpanded] = useState(false);
  const capacityCheck = checkSolarCapacity(_systemType, sizingResult.solarW);
  const displaySolarW = capacityCheck.cappedSolarW;
  const days = Math.max(1, Math.floor((sizingResult.batteryAh * voltage * 0.9) / Math.max(sizingResult.dailyWh, 1)));
  const seasonLabels: Record<SeasonKey, string> = {
    summer: "Summer", autumn: "Autumn", winter: "Winter", spring: "Spring",
  };
  const isNothing = haveType === "nothing";

  const savedFields = [
    {
      icon: "ri-battery-line",
      label: "Battery",
      value: `${sizingResult.batteryAh}Ah recommended`,
      note: "Calculated from your loads, autonomy days, and voltage",
      editHint: "Add your actual battery brand/model in Rig Hub → Components to get real SoC tracking",
      color: "var(--color-build)",
    },
    {
      icon: "ri-sun-line",
      label: "Solar",
      value: `${displaySolarW}W ${isNothing ? "recommended" : "installed"} (${sizingResult.solarW}W theoretical)`,
      note: `At ${sizingResult.sunHours}h/day for ${selectedRegion?.label ?? "your region"}`,
      editHint: "Add your actual panel brand/watts in Rig Hub → Components. Then sharpen accuracy by setting roof tilt, direction, and shade risk in Location Profile",
      color: "var(--color-warning)",
    },
    {
      icon: "ri-map-pin-line",
      label: "Location profile",
      value: selectedRegion?.label ?? "Not set",
      note: `${selectedSeasons.map((s) => seasonLabels[s]).join(", ")}`,
      editHint: "Set your exact roof tilt, panel direction, and shade risk in Rig Hub → Location Profile — this improves solar estimates by 15-30%",
      color: "var(--color-travel)",
    },
    {
      icon: "ri-plug-2-line",
      label: "Loads profile",
      value: `${activeLoads.length} load${activeLoads.length !== 1 ? "s" : ""} · ${sizingResult.dailyWh >= 1000 ? `${(sizingResult.dailyWh / 1000).toFixed(1)}kWh` : `${Math.round(sizingResult.dailyWh)}Wh`}/day`,
      note: "Duty cycles, surge ratings, and seasonal hours all applied",
      editHint: "Refine hours, wattage, and timing in Loads → Edit to match your actual usage patterns",
      color: "var(--color-help)",
    },
    {
      icon: "ri-shield-check-line",
      label: "Autonomy",
      value: `${days} days without sun`,
      note: `${voltage}V system · DoD depends on battery chemistry (LiFePO4 = 95%, AGM = 50%)`,
      editHint: "Autonomy updates automatically as you add or adjust components",
      color: "var(--color-learn)",
    },
  ];

  return (
    <div className="rounded-2xl border overflow-hidden mb-5" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3.5 cursor-pointer transition-all hover:opacity-80"
      >
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
            <i className="ri-save-line text-xs" style={{ color: "var(--color-learn)" }} />
          </div>
          <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
            What&apos;s saved to your rig — and what to refine
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))", color: "var(--color-learn)" }}>
            {savedFields.length} fields
          </span>
          <i className={expanded ? "ri-arrow-up-s-line text-sm" : "ri-arrow-down-s-line text-sm"} style={{ color: "var(--color-ink-faint)" }} />
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-2" style={{ borderTop: "1px solid var(--color-border-light)" }}>
          <p className="text-[10px] leading-relaxed pt-3 mb-2" style={{ color: "var(--color-ink-muted)" }}>
            Everything below is saved to your rig profile. The more you refine these details in Rig Hub, the more accurate every tool becomes — trip planner, solar forecast, maintenance reminders.
          </p>
          {savedFields.map((field) => (
            <div key={field.label} className="p-3 rounded-xl" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
              <div className="flex items-center gap-2 mb-1">
                <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${field.color}12` }}>
                  <i className={`${field.icon} text-[10px]`} style={{ color: field.color }} />
                </div>
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{field.label}</p>
                <p className="text-xs font-black ml-auto" style={{ color: field.color }}>{field.value}</p>
              </div>
              <p className="text-[10px] mb-1.5" style={{ color: "var(--color-ink-faint)" }}>{field.note}</p>
              <div className="flex items-start gap-1.5 px-2 py-1.5 rounded-lg" style={{ background: `${field.color}08`, border: `1px solid ${field.color}15` }}>
                <i className="ri-edit-line text-[9px] mt-0.5 flex-shrink-0" style={{ color: field.color }} />
                <p className="text-[9px] leading-relaxed" style={{ color: field.color }}>
                  <strong>To improve: </strong>{field.editHint}
                </p>
              </div>
            </div>
          ))}
          {savedSystemId && (
            <button
              onClick={() => onNavigate(`/rigs/${savedSystemId}?tab=components`)}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80 mt-2"
              style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, var(--color-border))" }}
            >
              <i className="ri-tools-line" />
              Refine components in Rig Hub
            </button>
          )}
        </div>
      )}
    </div>
  );
}