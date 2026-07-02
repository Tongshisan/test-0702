import { Link } from "react-router-dom";

interface Props {
  tool: "cable-checker" | "setup-guide" | "loads" | "component-wizard" | "panel-checker" | "battery-bank";
  label?: string;
  description?: string;
  compact?: boolean;
}

const TOOL_CONFIG = {
  "cable-checker": {
    icon: "ri-flashlight-line",
    color: "var(--color-cool)",
    defaultLabel: "Try this in the Wire Calculator",
    defaultDesc: "Enter your circuit values and get the correct cable size, fuse rating, and voltage drop instantly.",
    to: "/cable-checker",
    cta: "Open Wire Calculator",
  },
  "setup-guide": {
    icon: "ri-map-pin-line",
    color: "var(--color-success)",
    defaultLabel: "Try this in My Rigs",
    defaultDesc: "Set up your rig and location profile to apply these calculations automatically.",
    to: "/rigs",
    cta: "Open My Rigs",
  },
  "loads": {
    icon: "ri-plug-2-line",
    color: "var(--color-learn)",
    defaultLabel: "Calculate your daily load",
    defaultDesc: "Add your appliances to Load Planner and get your exact daily Wh requirement.",
    to: "/rigs",
    cta: "Open Load Planner",
  },
  "component-wizard": {
    icon: "ri-stack-line",
    color: "var(--color-connect)",
    defaultLabel: "Get component recommendations",
    defaultDesc: "The Component Wizard recommends specific products based on your system requirements.",
    to: "/components",
    cta: "Open Component Wizard",
  },
  "panel-checker": {
    icon: "ri-sun-line",
    color: "var(--color-build)",
    defaultLabel: "Check your panel configuration",
    defaultDesc: "Verify your panel string voltage and current against your MPPT controller.",
    to: "/panel-checker",
    cta: "Open Panel Checker",
  },
  "battery-bank": {
    icon: "ri-battery-2-charge-line",
    color: "var(--color-success)",
    defaultLabel: "Size your battery bank",
    defaultDesc: "Use the Battery Bank Calculator to find the right capacity for your daily load.",
    to: "/battery-bank",
    cta: "Open Battery Calculator",
  },
};

export default function TryInCalculator({ tool, label, description, compact = false }: Props) {
  const cfg = TOOL_CONFIG[tool];

  if (compact) {
    return (
      <Link
        to={cfg.to}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all hover:opacity-80 cursor-pointer whitespace-nowrap"
        style={{ background: `color-mix(in srgb, ${cfg.color} 10%, transparent)`, border: `1px solid color-mix(in srgb, ${cfg.color} 20%, transparent)`, color: cfg.color }}
      >
        <div className="w-3.5 h-3.5 flex items-center justify-center">
          <i className={`${cfg.icon} text-xs`} />
        </div>
        {label ?? cfg.cta}
        <i className="ri-arrow-right-line text-xs" />
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-4 rounded-xl p-4 my-5" style={{ background: `color-mix(in srgb, ${cfg.color} 10%, transparent)`, border: `1px solid color-mix(in srgb, ${cfg.color} 20%, transparent)` }}>
      <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${cfg.color} 10%, transparent)`, border: `1px solid color-mix(in srgb, ${cfg.color} 20%, transparent)` }}>
        <i className={`${cfg.icon} text-lg`} style={{ color: cfg.color }} />
      </div>
      <div className="flex-1">
        <p className="text-sm font-semibold" style={{ color: cfg.color }}>{label ?? cfg.defaultLabel}</p>
        <p className="text-xs text-white/40 mt-0.5 leading-relaxed">{description ?? cfg.defaultDesc}</p>
      </div>
      <Link
        to={cfg.to}
        className="flex items-center gap-1.5 hover:opacity-80 text-xs font-semibold px-4 py-2 rounded-full transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
        style={{ background: `color-mix(in srgb, ${cfg.color} 10%, transparent)`, border: `1px solid color-mix(in srgb, ${cfg.color} 20%, transparent)`, color: cfg.color }}
      >
        {cfg.cta} <i className="ri-arrow-right-line text-xs" />
      </Link>
    </div>
  );
}
