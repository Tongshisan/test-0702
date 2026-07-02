/**
 * VerticalAwarenessBanner
 *
 * Shows contextual guidance when the user's rig type is marine or cabin/tiny-home.
 * These verticals have unique rules, load profiles, and safety considerations that
 * vanlife-first content doesn't surface by default.
 *
 * - Marine: ABYC standards, tinned copper, bilge pumps, galvanic isolation
 * - Cabin: 24V preference, grid-tie hybrid, permit compliance, seasonal profiles
 * - Skoolie: similar to cabin but mobile — FMCSA/DOT compliance
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { SYSTEM_TYPE_META } from "@/lib/systemData";

interface VerticalInfo {
  title: string;
  subtitle: string;
  icon: string;
  color: string;
  tips: { icon: string; label: string; href: string }[];
  wattPrompt: string;
  learnLink?: string;
  learnLabel?: string;
}

const VERTICAL_INFO: Record<string, VerticalInfo> = {
  marine: {
    title: "Boat & Marine Electrical",
    subtitle: "ABYC E-11 standards apply to your build — we've got your back.",
    icon: "ri-ship-line",
    color: "#0891b2",
    tips: [
      { icon: "ri-shield-check-line", label: "Tinned copper cable is mandatory (ABYC)", href: "/rules?filter=marine" },
      { icon: "ri-drop-line", label: "Bilge pump must be on unswitched circuit", href: "/rules?filter=marine" },
      { icon: "ri-plug-line", label: "Shore power needs galvanic isolation", href: "/rules?filter=marine" },
      { icon: "ri-sun-line", label: "Half-cut panels handle bimini shading better", href: "/installation" },
    ],
    wattPrompt: "I have a sailing yacht. What are the key ABYC electrical requirements I need to know about?",
    learnLink: "/regulations?type=marine",
    learnLabel: "Marine Regulations",
  },
  cabin: {
    title: "Off-Grid Building Electrical",
    subtitle: "Cabins, tiny homes & sheds have different needs from mobile builds.",
    icon: "ri-home-3-line",
    color: "#22c55e",
    tips: [
      { icon: "ri-flashlight-line", label: "24V or 48V recommended for high loads", href: "/voltage-upgrade" },
      { icon: "ri-cloud-windy-line", label: "Size for winter — your darkest month matters most", href: "/rigs" },
      { icon: "ri-tools-line", label: "Grid-tie backup changes your battery sizing", href: "/battery-bank" },
      { icon: "ri-shield-check-line", label: "Permit requirements vary by jurisdiction", href: "/regulations" },
    ],
    wattPrompt: "I have an off-grid cabin. What voltage should I run, and how do I size for winter in my region?",
    learnLink: "/regulations",
    learnLabel: "Regulation Guide",
  },
  tiny_home: {
    title: "Tiny Home Electrical",
    subtitle: "Tiny homes on wheels (THOWs) have unique code compliance needs.",
    icon: "ri-home-gear-line",
    color: "#22c55e",
    tips: [
      { icon: "ri-flashlight-line", label: "24V preferred for high household loads", href: "/voltage-upgrade" },
      { icon: "ri-shield-check-line", label: "NFPA 1192 or ANSI/RVIA standards may apply", href: "/regulations" },
      { icon: "ri-tools-line", label: "Size battery for 2 cloudy days minimum", href: "/battery-bank" },
      { icon: "ri-plug-line", label: "Shore power inlet rated to your inverter charger", href: "/cable-checker" },
    ],
    wattPrompt: "I have a tiny home on wheels. What electrical standards apply and what voltage should I use?",
    learnLink: "/regulations",
    learnLabel: "Regulation Guide",
  },
  skoolie: {
    title: "Skoolie / Bus Conversion",
    subtitle: "Bus conversions have some unique electrical considerations.",
    icon: "ri-bus-line",
    color: "#f97316",
    tips: [
      { icon: "ri-car-line", label: "Chassis alternator may be 130A+ — leverage it", href: "/dcdc-sizer" },
      { icon: "ri-flashlight-line", label: "24V preferred — reduces cable sizing significantly", href: "/voltage-upgrade" },
      { icon: "ri-shield-check-line", label: "Keep vehicle wiring separate from house wiring", href: "/installation" },
      { icon: "ri-tools-line", label: "Roof structure load limits matter for heavy panels", href: "/panel-checker" },
    ],
    wattPrompt: "I have a school bus conversion. What are the best practices for the electrical system?",
    learnLink: "/guides",
    learnLabel: "Conversion Guides",
  },
  houseboat: {
    title: "Houseboat / Floating Home",
    subtitle: "Floating homes blend marine and household electrical requirements.",
    icon: "ri-sailboat-line",
    color: "#0891b2",
    tips: [
      { icon: "ri-shield-check-line", label: "Marine-grade components for bilge + dock areas", href: "/rules?filter=marine" },
      { icon: "ri-plug-line", label: "Shore power pedestals: 30A or 50A NEMA", href: "/cable-checker" },
      { icon: "ri-drop-line", label: "Galvanic corrosion is a real concern at marinas", href: "/rules?filter=marine" },
      { icon: "ri-flashlight-line", label: "48V systems make sense for large houseboats", href: "/voltage-upgrade" },
    ],
    wattPrompt: "I have a houseboat. What electrical standards apply and how do I prevent galvanic corrosion?",
    learnLink: "/regulations?type=marine",
    learnLabel: "Marine Regulations",
  },
  narrowboat: {
    title: "Narrowboat Electrical",
    subtitle: "Narrowboats follow British Waterways and BSS standards.",
    icon: "ri-ship-2-line",
    color: "#0891b2",
    tips: [
      { icon: "ri-shield-check-line", label: "BSS (Boat Safety Scheme) inspection required", href: "/regulations" },
      { icon: "ri-flashlight-line", label: "Diesel engine drives large alternator — use DC-DC", href: "/dcdc-sizer" },
      { icon: "ri-drop-line", label: "Battery ventilation mandatory in enclosed spaces", href: "/rules" },
      { icon: "ri-plug-line", label: "Shore power via 230V hook-up with RCD", href: "/cable-checker" },
    ],
    wattPrompt: "I have a narrowboat. What are the BSS requirements and best practices for my 12V system?",
    learnLink: "/regulations",
    learnLabel: "UK/EU Regulations",
  },
};

interface Props {
  systemType: string;
  dismissible?: boolean;
  compact?: boolean;
}

export default function VerticalAwarenessBanner({ systemType, dismissible = true, compact = false }: Props) {
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(`vertical_banner_dismissed_${systemType}`) === "1";
    } catch {
      return false;
    }
  });

  const info = VERTICAL_INFO[systemType];
  if (!info || dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try { localStorage.setItem(`vertical_banner_dismissed_${systemType}`, "1"); } catch { /* ignore */ }
  };

  const handleWattPrompt = () => {
    window.dispatchEvent(new CustomEvent("open-watt", { detail: { prefill: info.wattPrompt } }));
  };

  if (compact) {
    return (
      <div
        className="rounded-xl px-4 py-3 flex items-start gap-3"
        style={{ background: `${info.color}08`, border: `1px solid ${info.color}25` }}
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: `${info.color}15` }}>
          <i className={`${info.icon} text-sm`} style={{ color: info.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>{info.title}</p>
          <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{info.subtitle}</p>
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <button
              onClick={handleWattPrompt}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
              style={{ background: `${info.color}12`, color: info.color }}
            >
              <i className="ri-robot-2-line text-[9px]" />
              Ask Watt
            </button>
            {info.learnLink && (
              <button
                onClick={() => navigate(info.learnLink!)}
                className="text-[10px] font-semibold cursor-pointer"
                style={{ color: "var(--color-ink-faint)" }}
              >
                {info.learnLabel} →
              </button>
            )}
          </div>
        </div>
        {dismissible && (
          <button onClick={handleDismiss} className="w-6 h-6 flex items-center justify-center cursor-pointer flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-close-line text-xs" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ background: "var(--color-card)", border: `1px solid ${info.color}30` }}
    >
      {/* Header */}
      <div
        className="px-5 py-4 flex items-start justify-between gap-3"
        style={{ background: `${info.color}06`, borderBottom: `1px solid ${info.color}15` }}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: `${info.color}15` }}>
            <i className={`${info.icon} text-lg`} style={{ color: info.color }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>{info.title}</p>
            <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{info.subtitle}</p>
          </div>
        </div>
        {dismissible && (
          <button onClick={handleDismiss} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-close-line text-sm" />
          </button>
        )}
      </div>

      {/* Tips grid */}
      <div className="p-5">
        <p className="text-[10px] font-bold uppercase tracking-wider mb-3" style={{ color: "var(--color-ink-faint)" }}>
          Key considerations for your build type
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
          {info.tips.map((tip) => (
            <button
              key={tip.label}
              onClick={() => navigate(tip.href)}
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border cursor-pointer text-left transition-all"
              style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-border-light)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `${info.color}40`; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-border-light)"; }}
            >
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                style={{ background: `${info.color}12` }}>
                <i className={`${tip.icon} text-xs`} style={{ color: info.color }} />
              </div>
              <p className="text-xs leading-snug" style={{ color: "var(--color-ink-muted)" }}>{tip.label}</p>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={handleWattPrompt}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{ background: info.color, color: "#fff" }}
          >
            <i className="ri-robot-2-line text-xs" />
            Ask Watt about my {SYSTEM_TYPE_META[systemType]?.label ?? systemType}
          </button>
          {info.learnLink && (
            <button
              onClick={() => navigate(info.learnLink!)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap border"
              style={{ borderColor: `${info.color}30`, color: info.color, background: `${info.color}06` }}
            >
              <i className="ri-book-open-line text-xs" />
              {info.learnLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}