import { Link } from "react-router-dom";
import { usePalette } from "@/hooks/usePalette";

interface RelatedTool {
  to: string;
  icon: string;
  label: string;
  sub: string;
}

const ALL_TOOLS: Record<string, RelatedTool> = {
  loads: { to: "/rigs", icon: "ri-plug-2-line", label: "Load Planner", sub: "Plan your daily energy needs" },
  "solar-wiring": { to: "/solar-wiring", icon: "ri-flow-chart", label: "Solar Wiring Config", sub: "Panel strings & MPPT sizing" },
  "battery-bank": { to: "/battery-bank", icon: "ri-stack-line", label: "Battery Bank Config", sub: "Series & parallel battery sizing" },
  "cable-checker": { to: "/cable-checker", icon: "ri-git-branch-line", label: "Cable & Fuse Checker", sub: "Wire gauge & fuse sizing" },
  "panel-checker": { to: "/panel-checker", icon: "ri-checkbox-circle-line", label: "Panel Checker", sub: "Panel compatibility check" },
  "component-wizard": { to: "/components", icon: "ri-cpu-line", label: "Component Wizard", sub: "Full system component selection" },
  "inverter-load-plan": { to: "/inverter-load-plan", icon: "ri-calculator-line", label: "Inverter Load Planner", sub: "Inverter sizing & load planning" },
};

interface Props {
  currentTool: string;
  relatedKeys: string[];
}

export default function RelatedToolsStrip({ currentTool, relatedKeys }: Props) {
  const palette = usePalette();
  const accent = palette.learn;

  const tools = relatedKeys
    .filter((k) => k !== currentTool && ALL_TOOLS[k])
    .map((k) => ALL_TOOLS[k]);

  if (tools.length === 0) return null;

  return (
    <div className="rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--color-surface-border)]">
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${accent}12` }}>
          <i className="ri-tools-line text-sm" style={{ color: accent }} />
        </div>
        <div>
          <p className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>Related Tools</p>
          <p className="text-[10px]" style={{ color: "#9aab9d" }}>Continue your system design</p>
        </div>
      </div>
      <div className="p-4 flex flex-col gap-2">
        {tools.map((tool) => (
          <Link
            key={tool.to}
            to={tool.to}
            className="flex items-center gap-3 px-4 py-3 rounded-xl border transition-all cursor-pointer group"
            style={{ borderColor: "#e0dbd0", background: "#f8f6f1" }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.borderColor = `${accent}35`;
              (e.currentTarget as HTMLElement).style.background = `${accent}06`;
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.borderColor = "#e0dbd0";
              (e.currentTarget as HTMLElement).style.background = "#f8f6f1";
            }}
          >
            <div
              className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `${accent}10` }}
            >
              <i className={`${tool.icon} text-base`} style={{ color: accent }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold leading-tight" style={{ color: "#1c2b1e" }}>{tool.label}</p>
              <p className="text-[10px] mt-0.5" style={{ color: "#9aab9d" }}>{tool.sub}</p>
            </div>
            <div className="w-6 h-6 flex items-center justify-center flex-shrink-0">
              <i className="ri-arrow-right-line text-sm" style={{ color: "#c0ccc4" }} />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
