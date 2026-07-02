/**
 * UrgencyBanner — Low battery / time-critical alert banner
 * Now uses hours remaining instead of SOC% for threshold.
 * Appears above Energy Flow when hours remaining < 4h.
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useWatt } from "@/contexts/WattContext";

interface Props {
  soc: number;
  hoursRemaining?: number | null;
}

function fmtHoursRemaining(h: number): string {
  if (h >= 2) return `${Math.floor(h)}h remaining`;
  if (h >= 1) return `${Math.floor(h)}h ${Math.round((h % 1) * 60)}m remaining`;
  return `${Math.round(h * 60)}min remaining`;
}

export default function UrgencyBanner({ soc, hoursRemaining }: Props) {
  const navigate = useNavigate();
  const { openWatt } = useWatt();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  const isCritical = hoursRemaining !== null && hoursRemaining !== undefined ? hoursRemaining < 2 : soc < 20;
  const color = isCritical ? "var(--color-danger)" : "var(--color-warning)";
  const bg = isCritical ? "color-mix(in srgb, var(--color-danger) 8%, transparent)" : "color-mix(in srgb, var(--color-warning) 8%, transparent)";
  const border = isCritical ? "color-mix(in srgb, var(--color-danger) 30%, transparent)" : "color-mix(in srgb, var(--color-warning) 30%, transparent)";

  const timeLabel = hoursRemaining != null && Number.isFinite(hoursRemaining) && hoursRemaining < 999
    ? fmtHoursRemaining(hoursRemaining)
    : null;

  const title = isCritical
    ? `Battery critical — ${Math.round(soc)}% SOC`
    : `Battery low — ${Math.round(soc)}% SOC`;

  const subtitle = timeLabel
    ? `${timeLabel} at current load${isCritical ? " — immediate action recommended" : " — consider reducing loads or finding a charging source"}`
    : isCritical
      ? "Immediate action recommended — reduce all non-essential loads"
      : "Consider reducing loads or finding a charging source";

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ background: bg, border: `1px solid ${border}` }}
    >
      <div className="px-4 py-3 flex items-center gap-3">
        <div
          className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: `color-mix(in srgb, ${color} 10%, transparent)` }}
        >
          <i
            className={isCritical ? "ri-battery-low-line" : "ri-alert-line"}
            style={{ color, fontSize: 16 }}
          />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-extrabold" style={{ color }}>
            {title}
          </p>
          <p className="text-xs mt-0.5" style={{ color: "color-mix(in srgb, var(--color-ink) 50%, transparent)" }}>
            {subtitle}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => navigate("/rigs")}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: color }}
          >
            <i className="ri-scissors-cut-line text-[10px]" />
            Shed Loads
          </button>
          <button
            onClick={() => openWatt(`My battery is at ${Math.round(soc)}%${timeLabel ? ` with only ${timeLabel}` : ""} — what should I do right now?`)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{ background: "color-mix(in srgb, var(--color-ink) 4%, transparent)", color: "color-mix(in srgb, var(--color-ink) 60%, transparent)" }}
          >
            <i className="ri-robot-2-line text-[10px]" />
            Ask Watt
          </button>
          <button
            onClick={() => setDismissed(true)}
            className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ color: "color-mix(in srgb, var(--color-ink) 30%, transparent)" }}
          >
            <i className="ri-close-line text-xs" />
          </button>
        </div>
      </div>
    </div>
  );
}