import { useState } from "react";
import { useNavigate } from "react-router-dom";

interface Props {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

const LEARN_LINKS = [
  { to: "/electrical-basics", icon: "ri-seedling-line", label: "Electrical 101", desc: "Ohm's law, watts, volts, amps — the maths basics" },
  { to: "/electrical-deep-dive", icon: "ri-microscope-line", label: "Electrical Deep Dive", desc: "Full technical reference — formulas & theory" },
  { to: "/guides", icon: "ri-hammer-line", label: "How-To Guides", desc: "Step-by-step build instructions to fact-check against" },
  { to: "/troubleshooting", icon: "ri-tools-line", label: "Troubleshooting", desc: "Diagnose problems — check if advice is accurate" },
  { to: "/buyers-guide", icon: "ri-price-tag-3-line", label: "Buyer's Guide", desc: "Product recommendations — check spec claims" },
  { to: "/regulations", icon: "ri-shield-check-line", label: "Regulations", desc: "AU/NZ, EU, USA, Marine standards" },
  { to: "/glossary", icon: "ri-file-list-3-line", label: "Glossary", desc: "150+ terms — verify definitions are correct" },
  { to: "/faq", icon: "ri-question-answer-line", label: "FAQ", desc: "72+ questions — verify answers are accurate" },
];

const TOOLS_LINKS = [
  { to: "/rigs", icon: "ri-plug-2-line", label: "Load Planner", desc: "Verify Wh/day calculations" },
  { to: "/mppt-sizer", icon: "ri-cpu-line", label: "MPPT Sizer", desc: "Check controller sizing maths" },
  { to: "/cable-checker", icon: "ri-git-branch-line", label: "Cable & Fuse Checker", desc: "Verify cable amp ratings" },
  { to: "/inverter-sizer", icon: "ri-plug-2-line", label: "Inverter Sizer", desc: "Check inverter sizing output" },
  { to: "/battery-bank", icon: "ri-stack-line", label: "Battery Bank Config", desc: "Verify wiring config results" },
  { to: "/solar-wiring", icon: "ri-flow-chart", label: "Solar Wiring Config", desc: "Check series/parallel maths" },
  { to: "/dcdc-sizer", icon: "ri-battery-charge-line", label: "DC-DC Sizer", desc: "Verify alternator charge calcs" },
  { to: "/component-wizard", icon: "ri-magic-line", label: "Component Wizard", desc: "Check compatibility logic" },
];

const EXTERNAL_SOURCES = [
  { href: "https://www.iec.ch/standards", icon: "ri-global-line", label: "IEC Standards", desc: "International electrical standards" },
  { href: "https://standards.ieee.org", icon: "ri-global-line", label: "IEEE Standards", desc: "Institute of Electrical & Electronics Engineers" },
  { href: "https://www.legislation.gov.au", icon: "ri-government-line", label: "AU Legislation", desc: "Australian electrical regulations" },
  { href: "https://www.standards.org.au", icon: "ri-book-2-line", label: "Standards Australia", desc: "AS/NZS standards database" },
];

export default function FactCheckQuickRef({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const navigate = useNavigate();
  const [section, setSection] = useState<"learn" | "tools" | "external">("learn");

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="rounded-xl p-4 flex items-start gap-3" style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}15` }}>
          <i className="ri-links-line text-sm" style={{ color: accent }} />
        </div>
        <div>
          <p className="text-sm font-bold mb-0.5" style={{ color: text }}>Quick Reference</p>
          <p className="text-xs" style={{ color: textMuted }}>Jump to any page you're fact-checking, or open a tool to verify maths. Use these to cross-reference a claim before submitting your verdict.</p>
        </div>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 p-1 rounded-xl" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
        {(["learn", "tools", "external"] as const).map((s) => (
          <button key={s} onClick={() => setSection(s)}
            className="flex-1 py-2 rounded-lg text-xs font-bold cursor-pointer capitalize transition-all whitespace-nowrap"
            style={section === s ? { background: cardBg, color: accent, border: `1px solid ${accent}25` } : { color: textFaint, border: "1px solid transparent" }}>
            {s === "learn" ? "Learn Content" : s === "tools" ? "Calculators" : "External Sources"}
          </button>
        ))}
      </div>

      {/* Learn content links */}
      {section === "learn" && (
        <div className="flex flex-col gap-1.5">
          <p className="text-[10px] font-bold uppercase tracking-widest px-1 mb-1" style={{ color: textFaint }}>
            Pages you are verifying accuracy for
          </p>
          {LEARN_LINKS.map(({ to, icon, label, desc }) => (
            <button key={to} onClick={() => navigate(to)}
              className="flex items-center gap-3 p-3 rounded-xl text-left cursor-pointer transition-all w-full group"
              style={{ background: cardBg, border: `1px solid ${border}` }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}10` }}>
                <i className={`${icon} text-xs`} style={{ color: accent }} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold truncate" style={{ color: text }}>{label}</p>
                <p className="text-[10px] truncate" style={{ color: textMuted }}>{desc}</p>
              </div>
              <i className="ri-external-link-line text-[10px] flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: accent }} />
            </button>
          ))}
        </div>
      )}

      {/* Tools links */}
      {section === "tools" && (
        <div className="flex flex-col gap-1.5">
          <p className="text-[10px] font-bold uppercase tracking-widest px-1 mb-1" style={{ color: textFaint }}>
            Run a calculation to verify reported outputs
          </p>
          <div className="rounded-xl p-3 mb-2 flex items-start gap-2" style={{ background: "#fffbeb", border: "1px solid #fef08a" }}>
            <i className="ri-lightbulb-line text-xs text-[var(--color-warning)] flex-shrink-0 mt-0.5" />
            <p className="text-[10px] text-[var(--color-warning)] leading-relaxed">Open the calculator, enter the same inputs as the reported issue, and verify whether the output matches the complaint. Copy the result URL to use as your source.</p>
          </div>
          {TOOLS_LINKS.map(({ to, icon, label, desc }) => (
            <button key={to} onClick={() => navigate(to)}
              className="flex items-center gap-3 p-3 rounded-xl text-left cursor-pointer transition-all w-full group"
              style={{ background: cardBg, border: `1px solid ${border}` }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}10` }}>
                <i className={`${icon} text-xs`} style={{ color: accent }} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold truncate" style={{ color: text }}>{label}</p>
                <p className="text-[10px] truncate" style={{ color: textMuted }}>{desc}</p>
              </div>
              <i className="ri-external-link-line text-[10px] flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: accent }} />
            </button>
          ))}
        </div>
      )}

      {/* External sources */}
      {section === "external" && (
        <div className="flex flex-col gap-1.5">
          <p className="text-[10px] font-bold uppercase tracking-widest px-1 mb-1" style={{ color: textFaint }}>
            Authoritative external standards &amp; regulations
          </p>
          {EXTERNAL_SOURCES.map(({ href, icon, label, desc }) => (
            <a key={href} href={href} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-3 p-3 rounded-xl text-left cursor-pointer transition-all w-full group"
              style={{ background: cardBg, border: `1px solid ${border}` }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accent}10` }}>
                <i className={`${icon} text-xs`} style={{ color: accent }} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold truncate" style={{ color: text }}>{label}</p>
                <p className="text-[10px] truncate" style={{ color: textMuted }}>{desc}</p>
              </div>
              <i className="ri-external-link-line text-[10px] flex-shrink-0" style={{ color: textFaint }} />
            </a>
          ))}

          {/* Helpful tip */}
          <div className="rounded-xl p-3 mt-2" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
            <p className="text-[10px] font-bold mb-1" style={{ color: text }}>Tip: Finding product datasheets</p>
            <p className="text-[10px] leading-relaxed" style={{ color: textMuted }}>
              Search: <span className="font-mono font-bold">[brand] [model] datasheet filetype:pdf</span> on Google. Most manufacturers publish spec sheets as PDFs — link directly to the PDF as your source.
            </p>
          </div>
        </div>
      )}

      {/* Scope reminder */}
      <div className="rounded-xl p-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
        <p className="text-[10px] font-bold mb-1.5" style={{ color: text }}>What Fact Checkers verify</p>
        <div className="flex flex-col gap-1">
          {[
            { icon: "ri-book-open-line", label: "Knowledge base accuracy", color: "#22c55e" },
            { icon: "ri-calculator-line", label: "Calculator maths (Ohm's law, derating, MPPT)", color: "#22c55e" },
            { icon: "ri-robot-line", label: "AI response quality & cited data", color: "#22c55e" },
            { icon: "ri-question-answer-line", label: "Community answer technical accuracy", color: "#22c55e" },
            { icon: "ri-database-2-line", label: "Product spec accuracy (escalated from spec review)", color: "#f97316" },
          ].map(({ icon, label, color }) => (
            <div key={label} className="flex items-center gap-2">
              <i className={`${icon} text-[10px] flex-shrink-0`} style={{ color }} />
              <span className="text-[10px]" style={{ color: textMuted }}>{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
