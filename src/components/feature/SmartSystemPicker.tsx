/**
 * SmartSystemPicker
 *
 * A reusable dropdown that lets users switch between their saved systems.
 * Shows the smart display name (nickname or auto-name), system type icon,
 * voltage badge, and spec chips.
 *
 * Usage:
 *   <SmartSystemPicker
 *     systems={allSystems}
 *     activeId={activeSystemId}
 *     onChange={(id) => setActiveSystemId(id)}
 *   />
 */

import { useState, useRef, useEffect } from "react";
import type { OffGridSystem } from "@/lib/systemData";
import { SYSTEM_TYPE_META, getDisplayName, getDisplaySubtitle } from "@/lib/systemData";
import { systemTotalBatteryAh, systemTotalSolarW } from "@/lib/componentsBridge";

interface Props {
  systems: OffGridSystem[];
  activeId: string | null;
  onChange: (id: string) => void;
  compact?: boolean;
  className?: string;
}

function SpecBadge({ label, color }: { label: string; color: string }) {
  return (
    <span
      className="text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap"
      style={{ background: `${color}15`, color }}
    >
      {label}
    </span>
  );
}

export default function SmartSystemPicker({ systems, activeId, onChange, compact = false, className = "" }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const activeSystem = systems.find((s) => s.id === activeId) ?? systems[0] ?? null;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  if (!activeSystem) return null;

  const meta = SYSTEM_TYPE_META[activeSystem.type];
  const displayName = getDisplayName(activeSystem);
  const subtitle = getDisplaySubtitle(activeSystem);

  // Spec chips for the active system
  const specChips: { label: string; color: string }[] = [
    { label: `${activeSystem.voltage}V`, color: meta.color },
  ];
  const activeBatteryAh = systemTotalBatteryAh(activeSystem);
  const activeSolarW = systemTotalSolarW(activeSystem);
  if (activeBatteryAh > 0) {
    specChips.push({ label: `${activeBatteryAh}Ah`, color: "#22c55e" });
  }
  if (activeSolarW > 0) {
    specChips.push({ label: `${activeSolarW}W`, color: "#f97316" });
  }

  return (
    <div className={`relative ${className}`} ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2.5 px-3 py-2 rounded-xl border cursor-pointer transition-all whitespace-nowrap"
        style={{
          background: open ? `${meta.color}08` : "#fafaf8",
          borderColor: open ? `${meta.color}35` : "#e8e3da",
        }}
      >
        {/* System icon */}
        <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${meta.color}15` }}>
          <i className={`${meta.icon} text-[11px]`} style={{ color: meta.color }} />
        </div>

        {/* Name */}
        <div className="flex flex-col items-start min-w-0">
          <span className="text-xs font-bold leading-tight truncate max-w-[140px]" style={{ color: "#1c2b1e" }}>
            {displayName}
          </span>
          {!compact && subtitle && (
            <span className="text-[9px] leading-tight truncate max-w-[140px]" style={{ color: "#a0b0a4" }}>
              {subtitle}
            </span>
          )}
        </div>

        {/* Spec chips — hidden in compact mode */}
        {!compact && (
          <div className="hidden sm:flex items-center gap-1 flex-shrink-0">
            {specChips.slice(0, 2).map((c) => (
              <SpecBadge key={c.label} label={c.label} color={c.color} />
            ))}
          </div>
        )}

        {/* Chevron */}
        <i className={`${open ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm flex-shrink-0`} style={{ color: "#a0b0a4" }} />
      </button>

      {/* Dropdown */}
      {open && systems.length > 1 && (
        <div
          className="absolute top-full left-0 mt-1.5 w-72 rounded-2xl border overflow-hidden z-50"
          style={{ background: "#ffffff", borderColor: "#e8e3da" }}
        >
          <div className="px-3 py-2 border-b" style={{ borderColor: "#f0ece4" }}>
            <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "#a0b0a4" }}>
              Switch system
            </p>
          </div>
          <div className="max-h-64 overflow-y-auto">
            {systems.map((sys) => {
              const m = SYSTEM_TYPE_META[sys.type];
              const name = getDisplayName(sys);
              const sub = getDisplaySubtitle(sys);
              const isActive = sys.id === activeId;

              const chips: { label: string; color: string }[] = [
                { label: `${sys.voltage}V`, color: m.color },
              ];
              const sysBatteryAh = systemTotalBatteryAh(sys);
              const sysSolarW = systemTotalSolarW(sys);
              if (sysBatteryAh > 0) {
                chips.push({ label: `${sysBatteryAh}Ah`, color: "#22c55e" });
              }
              if (sysSolarW > 0) {
                chips.push({ label: `${sysSolarW}W`, color: "#f97316" });
              }

              return (
                <button
                  key={sys.id}
                  onClick={() => { onChange(sys.id); setOpen(false); }}
                  className="w-full flex items-center gap-3 px-3 py-3 border-b text-left cursor-pointer transition-all"
                  style={{
                    borderColor: "#f0ece4",
                    background: isActive ? `${m.color}06` : "transparent",
                  }}
                  onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = "#f8f6f1"; }}
                  onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = "transparent"; }}
                >
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${m.color}15` }}>
                    <i className={`${m.icon} text-sm`} style={{ color: m.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate" style={{ color: "#1c2b1e" }}>{name}</p>
                    {sub && <p className="text-[10px] truncate" style={{ color: "#a0b0a4" }}>{sub}</p>}
                    <div className="flex items-center gap-1 mt-1 flex-wrap">
                      {chips.map((c) => (
                        <SpecBadge key={c.label} label={c.label} color={c.color} />
                      ))}
                    </div>
                  </div>
                  {isActive && (
                    <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: `${m.color}15` }}>
                      <i className="ri-check-line text-[10px]" style={{ color: m.color }} />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
