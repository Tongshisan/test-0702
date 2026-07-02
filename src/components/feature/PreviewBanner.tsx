import { useState } from "react";
import type { OffGridSystem } from "@/lib/systemData";
import { SYSTEM_TYPE_META } from "@/lib/systemData";

interface Props {
  previewSystem: OffGridSystem;
  primarySystem: OffGridSystem | null;
  onMakePrimary: () => void;
  onDismiss: () => void;
}

export default function PreviewBanner({ previewSystem, primarySystem, onMakePrimary, onDismiss }: Props) {
  const [expanded, setExpanded] = useState(false);
  const meta = SYSTEM_TYPE_META[previewSystem.type];

  return (
    <div
      className="rounded-xl border overflow-hidden mb-4"
      style={{
        background: "#f59e0b08",
        borderColor: "#f59e0b30",
      }}
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <div
          className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: "#f59e0b15" }}
        >
          <i className="ri-eye-line text-sm" style={{ color: "#f59e0b" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>
            Previewing{" "}
            <span style={{ color: meta.color }}>{previewSystem.name}</span>
          </p>
          <p className="text-[10px]" style={{ color: "#6b7c6e" }}>
            Your primary system is still{" "}
            <strong>{primarySystem?.name ?? "unset"}</strong>
            {expanded
              ? ". Only the dashboard display changes in preview mode."
              : ". Tap to see what changes when you switch."}
          </p>
        </div>
        <button
          onClick={() => setExpanded(!expanded)}
          className="text-[10px] font-bold px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap flex-shrink-0"
          style={{ background: "#f59e0b15", color: "#f59e0b" }}
        >
          {expanded ? "Less" : "More"}
        </button>
        <button
          onClick={onMakePrimary}
          className="text-[10px] font-bold px-3 py-1.5 rounded-lg text-white cursor-pointer whitespace-nowrap flex-shrink-0"
          style={{ background: "#f59e0b" }}
        >
          Make primary
        </button>
        <button
          onClick={onDismiss}
          className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
          style={{ color: "#d1cfc8" }}
        >
          <i className="ri-close-line text-xs" />
        </button>
      </div>

      {expanded && (
        <div className="px-4 pb-3">
          <div className="flex flex-col gap-1.5">
            {[
              { icon: "ri-map-pin-line", label: "Regulations", desc: "Switch to local electrical standards" },
              { icon: "ri-sun-line", label: "Solar Forecast", desc: "Update sun hours and seasonal data" },
              { icon: "ri-customer-service-2-line", label: "Support", desc: "Component-specific help context" },
              { icon: "ri-group-line", label: "Community", desc: "Relevant builds for your setup type" },
              { icon: "ri-palette-line", label: "Theme", desc: "Location-based colours and imagery" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2 text-[10px]" style={{ color: "#6b7c6e" }}>
                <i className={`${item.icon} text-[10px]`} style={{ color: "#a0b0a4" }} />
                <span className="font-semibold">{item.label}:</span>
                <span>{item.desc}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}