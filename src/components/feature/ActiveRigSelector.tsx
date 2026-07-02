/**
 * ActiveRigSelector — Compact dropdown in the top nav to switch between rigs
 *
 * Shows active rig name + type icon.
 * Dropdown lists all rigs with progress indicators.
 */

import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { useActiveRig } from "@/hooks/useActiveRig";
import { SYSTEM_TYPE_META, type OffGridSystem } from "@/lib/systemData";

interface Props {
  systems: OffGridSystem[];
  onSwitch: (id: string) => void;
}

export default function ActiveRigSelector({ systems, onSwitch }: Props) {
  const { activeSystemId } = useActiveRig();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const activeSystem = systems.find((s) => s.id === activeSystemId) ?? systems[0];
  if (!activeSystem) return null;

  const meta = SYSTEM_TYPE_META[activeSystem.type];

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer transition-all whitespace-nowrap"
        style={{
          background: `${meta.color}08`,
          borderColor: `${meta.color}25`,
          color: meta.color,
        }}
      >
        <div className="w-6 h-6 flex items-center justify-center rounded-md" style={{ background: `${meta.color}15` }}>
          <i className={`${meta.icon} text-xs`} />
        </div>
        <span className="text-xs font-bold hidden sm:inline">{activeSystem.name || meta.label}</span>
        <i className={`ri-arrow-down-s-line text-xs transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          className="absolute top-full right-0 mt-2 w-64 rounded-xl border shadow-lg overflow-hidden z-50"
          style={{ background: "#ffffff", borderColor: "#e8e3da" }}
        >
          <div className="p-2">
            <p className="text-[9px] font-bold uppercase tracking-wider px-2 py-1" style={{ color: "#a0a89e" }}>
              Your Rigs
            </p>
            {systems.map((sys) => {
              const sMeta = SYSTEM_TYPE_META[sys.type];
              const isActive = sys.id === activeSystemId;
              return (
                <button
                  key={sys.id}
                  onClick={() => { onSwitch(sys.id); setOpen(false); }}
                  className="w-full flex items-center gap-2 px-2 py-2 rounded-lg text-left cursor-pointer transition-all"
                  style={isActive
                    ? { background: `${sMeta.color}08`, color: sMeta.color }
                    : { background: "transparent", color: "#6b7c6e" }
                  }
                >
                  <div className="w-6 h-6 flex items-center justify-center rounded-md" style={{ background: `${sMeta.color}12` }}>
                    <i className={`${sMeta.icon} text-xs`} style={{ color: sMeta.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate">{sys.name || sMeta.label}</p>
                    <p className="text-[9px]" style={{ color: isActive ? sMeta.color : "#a0b0a4" }}>
                      {sys.voltage}V · {sMeta.label.split(" / ")[0]}
                    </p>
                  </div>
                  {isActive && <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: sMeta.color }} />}
                </button>
              );
            })}
          </div>
          <div className="border-t p-2" style={{ borderColor: "#f0ece4" }}>
            <Link
              to="/rigs"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 px-2 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-all"
              style={{ color: "var(--color-learn)" }}
            >
              <i className="ri-add-line" />
              Add new rig
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}