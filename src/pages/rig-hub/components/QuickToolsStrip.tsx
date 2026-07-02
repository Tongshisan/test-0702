import { useState } from "react";
import { useNavigate } from "react-router-dom";

/* ── Palette ── */
const P = {
  ink: "var(--color-ink)",
  inkFaint: "var(--color-ink-faint)",
  cardBg: "var(--color-card)",
};

interface ToolItem {
  label: string;
  icon: string;
  path: string;
  accent?: boolean;
}

interface Props {
  accentColor: string;
  systemId: string;
}

/* ═══════════════════════════════════════════════════════════════
   QUICK TOOLS — Compact expandable strip inside tab content.
   Starts collapsed, expands on click. Clean action-oriented labels.
   ═══════════════════════════════════════════════════════════════ */
export default function QuickToolsStrip({ accentColor, systemId }: Props) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);

  const tools: ToolItem[] = [
    { label: "Load Calculator", icon: "ri-plug-2-line", path: `/loads?systemId=${systemId}`, accent: true },
    { label: "Solar Calculator", icon: "ri-sun-line", path: "/solar-forecast" },
    { label: "Panel Positioner", icon: "ri-map-pin-line", path: "/panel-positioner" },
    { label: "MPPT Sizer", icon: "ri-cpu-line", path: "/mppt-sizer" },
    { label: "Battery Bank", icon: "ri-battery-2-charge-line", path: "/battery-bank" },
    { label: "Wiring Guide", icon: "ri-node-tree", path: "/installation" },
    { label: "Rules Registry", icon: "ri-shield-check-line", path: "/rules" },
    { label: "Trip Planner", icon: "ri-route-line", path: `/trip-planner?systemId=${systemId}` },
  ];

  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: P.cardBg, borderColor: "var(--color-surface-border)" }}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <i className="ri-tools-line text-xs" style={{ color: "var(--color-ink-muted)" }} />
          <span className="text-xs font-semibold" style={{ color: P.ink }}>Quick Tools</span>
          {!expanded && (
            <span className="text-[9px] font-bold" style={{ color: P.inkFaint }}>
              {tools.length} tools
            </span>
          )}
        </div>
        <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-xs`} style={{ color: P.inkFaint }} />
      </button>

      {expanded && (
        <div className="px-4 pb-4">
          <div className="flex flex-wrap gap-2">
            {tools.map((tool) => (
              <button
                key={tool.label}
                onClick={() => navigate(tool.path)}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-all whitespace-nowrap"
                style={{
                  background: tool.accent ? `${accentColor}08` : "var(--color-surface)",
                  borderColor: tool.accent ? `${accentColor}25` : "var(--color-surface-border)",
                  color: tool.accent ? accentColor : P.ink,
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.background = tool.accent
                    ? `${accentColor}12`
                    : "var(--color-surface-subtle)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.background = tool.accent
                    ? `${accentColor}08`
                    : "var(--color-surface)";
                }}
              >
                <i className={`${tool.icon} text-xs`} style={{ color: tool.accent ? accentColor : "var(--color-ink-muted)" }} />
                {tool.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}