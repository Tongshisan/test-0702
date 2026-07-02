/**
 * MultiRigSummary — Horizontal strip showing all rigs at once
 * Only renders when user has 2+ rigs.
 */

import { useNavigate } from "react-router-dom";
import { useActiveRig } from "@/hooks/useActiveRig";
import { SYSTEM_TYPE_META, getDisplayName } from "@/lib/systemData";
import type { OffGridSystem } from "@/lib/systemData";

interface Props {
  allRigs: OffGridSystem[];
  activeRigId: string | null;
  onSwitch: (id: string) => void;
}

export default function MultiRigSummary({ allRigs, activeRigId, onSwitch }: Props) {
  const navigate = useNavigate();

  if (allRigs.length <= 1) return null;

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ background: "var(--color-card)", border: "1px solid color-mix(in srgb, var(--color-ink) 7%, transparent)" }}
    >
      <div
        className="px-4 py-2.5 flex items-center justify-between border-b"
        style={{ borderColor: "color-mix(in srgb, var(--color-ink) 6%, transparent)" }}
      >
        <div className="flex items-center gap-2">
          <i className="ri-stack-line text-xs" style={{ color: "color-mix(in srgb, var(--color-ink) 45%, transparent)" }} />
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "color-mix(in srgb, var(--color-ink) 45%, transparent)" }}>
            Your Rigs ({allRigs.length})
          </p>
        </div>
        <button
          onClick={() => navigate("/rigs")}
          className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ color: "var(--color-warning)" }}
        >
          Manage →
        </button>
      </div>

      <div className="flex items-stretch overflow-x-auto">
        {allRigs.map((rig) => {
          const meta = SYSTEM_TYPE_META[rig.type] ?? SYSTEM_TYPE_META.van;
          const isActive = rig.id === activeRigId;
          const ec = rig.existingComponents;
          const hasBattery = !!ec?.battery;
          const hasSolar = !!ec?.panels;

          return (
            <button
              key={rig.id}
              onClick={() => onSwitch(rig.id)}
              className="flex flex-col gap-2 px-4 py-3 border-r last:border-r-0 cursor-pointer transition-all flex-shrink-0 min-w-[140px] text-left"
              style={{
                borderColor: "color-mix(in srgb, var(--color-ink) 6%, transparent)",
                background: isActive ? `color-mix(in srgb, ${meta.color} 8%, transparent)` : "transparent",
              }}
              onMouseEnter={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.background = "color-mix(in srgb, var(--color-ink) 3%, transparent)"; }}
              onMouseLeave={(e) => { if (!isActive) (e.currentTarget as HTMLElement).style.background = "transparent"; }}
            >
              <div className="flex items-center gap-2">
                <div
                  className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
                  style={{ background: `color-mix(in srgb, ${meta.color} 10%, transparent)` }}
                >
                  <i className={`${meta.icon} text-[10px]`} style={{ color: meta.color }} />
                </div>
                <span className="text-xs font-bold truncate max-w-[90px]" style={{ color: "var(--color-ink)" }}>
                  {getDisplayName(rig)}
                </span>
                {isActive && (
                  <span
                    className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                    style={{ background: meta.color }}
                  />
                )}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className="text-[9px] px-1.5 py-0.5 rounded-full"
                  style={{ background: "color-mix(in srgb, var(--color-ink) 6%, transparent)", color: "color-mix(in srgb, var(--color-ink) 45%, transparent)" }}
                >
                  {rig.voltage}V
                </span>
                {hasBattery && (
                  <span
                    className="text-[9px] px-1.5 py-0.5 rounded-full"
                    style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}
                  >
                    Battery
                  </span>
                )}
                {hasSolar && (
                  <span
                    className="text-[9px] px-1.5 py-0.5 rounded-full"
                    style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}
                  >
                    Solar
                  </span>
                )}
              </div>
            </button>
          );
        })}

        {/* Add rig button */}
        <button
          onClick={() => navigate("/new-rig")}
          className="flex flex-col items-center justify-center gap-1.5 px-4 py-3 cursor-pointer transition-all flex-shrink-0 min-w-[80px]"
          style={{ color: "color-mix(in srgb, var(--color-ink) 20%, transparent)" }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-warning)"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "color-mix(in srgb, var(--color-ink) 25%, transparent)"; }}
        >
          <i className="ri-add-circle-line text-lg" />
          <span className="text-[9px] font-bold whitespace-nowrap">Add rig</span>
        </button>
      </div>
    </div>
  );
}