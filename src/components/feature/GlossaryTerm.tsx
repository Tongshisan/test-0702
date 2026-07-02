import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";

// ── Glossary lookup map ───────────────────────────────────────────────────────
const GLOSSARY_LOOKUP: Record<string, { def: string; slug: string; also?: string }> = {
  "MPPT": { slug: "mppt", def: "Maximum Power Point Tracking — a charge controller algorithm that continuously adjusts to extract maximum power from the solar array. Typically 93–98% efficient.", also: "PWM" },
  "PWM": { slug: "pwm", def: "Pulse Width Modulation — a simpler charge controller type that forces the panel to operate at battery voltage. Typically 20–30% less efficient than MPPT.", also: "MPPT" },
  "SoC": { slug: "state-of-charge", def: "State of Charge — how full a battery is, expressed as a percentage. 100% = fully charged, 0% = completely discharged.", also: "DoD" },
  "DoD": { slug: "depth-of-discharge", def: "Depth of Discharge — the percentage of battery capacity that has been used. LiFePO4 can safely use 80–95% DoD. AGM should be limited to 50% DoD.", also: "SoC" },
  "LiFePO4": { slug: "lifepo4", def: "Lithium Iron Phosphate — the safest and most durable lithium battery chemistry for off-grid use. Rated 3,000–6,000 cycles, 80–95% usable DoD.", also: "BMS" },
  "AGM": { slug: "agm", def: "Absorbent Glass Mat — a sealed lead-acid battery. Maintenance-free, 400–800 cycles at 50% DoD. Heavier and less efficient than LiFePO4." },
  "BMS": { slug: "bms", def: "Battery Management System — electronics that monitor and protect individual cells in a lithium battery pack. Handles over-voltage, under-voltage, over-current, and temperature protection.", also: "LiFePO4" },
  "Voc": { slug: "open-circuit-voltage", def: "Open Circuit Voltage — the voltage produced by a solar panel or battery with no load connected. Always higher than working voltage.", also: "Vmp" },
  "Vmp": { slug: "vmp", def: "Voltage at Maximum Power — the panel voltage at which it produces its rated wattage under STC. This is what an MPPT controller continuously tracks.", also: "Voc" },
  "AWG": { slug: "awg", def: "American Wire Gauge — the US/CA wire sizing standard. Inverse scale: larger AWG number = thinner wire. AWG 10 ≈ 6mm², AWG 4 ≈ 25mm²." },
  "PSH": { slug: "psh", def: "Peak Sun Hours — the number of hours per day a location receives full-strength sunlight (1,000W/m²). Not daylight hours — a 12h daylight location may have only 4–5 PSH." },
  "STC": { slug: "stc", def: "Standard Test Conditions — the laboratory conditions under which solar panels are rated: 1,000W/m² irradiance, 25°C cell temperature. Real-world output is typically 70–85% of STC." },
  "C-rate": { slug: "c-rate", def: "The rate at which a battery is charged or discharged relative to its capacity. 1C = full charge/discharge in 1 hour. Exceeding the C-rate reduces capacity and damages batteries." },
  "Ah": { slug: "amp-hour", def: "Amp-hour — a measure of electric charge (battery capacity). A 100Ah battery can theoretically deliver 10A for 10 hours. Multiply by voltage to get Wh.", also: "Wh" },
  "Wh": { slug: "watt-hour", def: "Watt-hour — a unit of energy. 1 Wh = 1 watt consumed for 1 hour. Used to measure battery capacity and daily energy consumption.", also: "Ah" },
  "kWh": { slug: "kilowatt-hour", def: "Kilowatt-hour — 1,000 watt-hours. The standard unit for energy billing and large battery capacities." },
  "VA": { slug: "volt-ampere", def: "Volt-Ampere — apparent power in an AC circuit: V × A without considering power factor. Some inverters are rated in VA rather than watts." },
  "RCD": { slug: "rcd", def: "Residual Current Device — a safety device that disconnects AC power within 30ms if current leaks to earth. Mandatory for all AC circuits from an inverter in AU/NZ.", also: "GFCI" },
  "GFCI": { slug: "gfci", def: "Ground Fault Circuit Interrupter — US equivalent of RCD. Required on all AC inverter output circuits under NEC. Disconnects in ~25ms when current leakage to ground is detected.", also: "RCD" },
  "DC-DC": { slug: "dc-dc-charger", def: "DC-DC Charger (B2B) — takes power from the vehicle start battery/alternator and converts it to the correct multi-stage charge profile for the leisure battery. Works with smart alternators.", also: "VSR" },
  "VSR": { slug: "vsr", def: "Voltage Sensitive Relay — connects start and leisure batteries when alternator voltage exceeds ~13.7V. Unreliable with smart alternators. Use a DC-DC charger instead.", also: "DC-DC" },
  "ANL": { slug: "anl-fuse", def: "ANL Fuse — a high-current bolt-down fuse for lead-acid battery protection. NOT suitable for LiFePO4 — lithium fault currents can cause ANL elements to arc and weld closed.", also: "Class T" },
  "Class T": { slug: "class-t-fuse", def: "Class T Fuse — a fast-blow, current-limiting fuse mandatory for LiFePO4 battery terminals. Clears in microseconds — fast enough for lithium fault currents.", also: "ANL" },
  "Ampacity": { slug: "ampacity", def: "The maximum continuous current a cable can carry without exceeding its temperature rating. Depends on cable cross-section, insulation rating, ambient temperature, and installation method." },
  "Voltage Drop": { slug: "voltage-drop", def: "The reduction in voltage along a cable due to its resistance. Aim for less than 3% on any circuit run. For 12V: max 0.36V; for 24V: max 0.72V." },
  "Peukert": { slug: "peukert-effect", def: "Peukert Effect — lead-acid batteries deliver less capacity when discharged at higher rates. A 100Ah AGM at 1C may only deliver 60–70Ah. LiFePO4 is minimally affected." },
  "Shunt": { slug: "shunt", def: "A precision low-resistance resistor in the negative cable. A battery monitor measures the tiny voltage drop across it to calculate current flow and track state of charge.", also: "SoC" },
};

interface Props {
  term: string;
  children?: React.ReactNode;
}

export default function GlossaryTerm({ term, children }: Props) {
  const data = GLOSSARY_LOOKUP[term];
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<"above" | "below">("below");
  const [side, setSide] = useState<"left" | "right">("left");
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  // Determine tooltip position based on available space
  useEffect(() => {
    if (!open || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    setPos(spaceBelow < 200 ? "above" : "below");
    // Prevent tooltip from going off right edge
    const spaceRight = window.innerWidth - rect.left;
    setSide(spaceRight < 300 ? "right" : "left");
  }, [open]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (
        triggerRef.current && !triggerRef.current.contains(e.target as Node) &&
        tooltipRef.current && !tooltipRef.current.contains(e.target as Node)
      ) setOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  if (!data) return <span>{children ?? term}</span>;

  const posStyle = pos === "above"
    ? { bottom: "calc(100% + 10px)" }
    : { top: "calc(100% + 10px)" };

  const sideStyle = side === "right"
    ? { right: 0 }
    : { left: 0 };

  const arrowStyle = pos === "above"
    ? { bottom: "-6px", borderTop: "none", borderLeft: "none" }
    : { top: "-6px", borderBottom: "none", borderRight: "none" };

  const arrowSide = side === "right" ? { right: "12px" } : { left: "12px" };

  return (
    <span className="relative inline-block">
      <span
        ref={triggerRef}
        className="cursor-help border-b border-dashed border-[color-mix(in_srgb,var(--color-warning)_60%,transparent)] text-inherit transition-colors hover:border-[var(--color-warning)]"
        onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}
        aria-label={`Definition: ${term}`}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((v) => !v); } }}
      >
        {children ?? term}
      </span>

      {open && (
        <div
          ref={tooltipRef}
          className="absolute z-[500] w-72 rounded-xl text-left"
          style={{
            background: "#1c2b1e",
            border: "1px solid rgba(168,213,181,0.2)",
            boxShadow: "0 12px 40px color-mix(in srgb, #000 40%, transparent)",
            ...posStyle,
            ...sideStyle,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Arrow */}
          <div
            className="absolute w-2.5 h-2.5 rotate-45"
            style={{
              background: "#1c2b1e",
              border: "1px solid rgba(168,213,181,0.2)",
              ...arrowStyle,
              ...arrowSide,
            }}
          />

          {/* Header */}
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 15%, transparent)" }}>
                <i className="ri-book-open-line text-[10px]" style={{ color: "var(--color-build)" }} />
              </div>
              <span className="text-xs font-black text-white">{term}</span>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="w-5 h-5 flex items-center justify-center rounded cursor-pointer transition-colors"
              style={{ color: "rgba(168,213,181,0.4)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(168,213,181,0.9)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(168,213,181,0.4)"; }}
              aria-label="Close"
            >
              <i className="ri-close-line text-xs" />
            </button>
          </div>

          {/* Definition */}
          <p className="text-xs leading-relaxed px-4 pb-3" style={{ color: "rgba(255,255,255,0.7)" }}>
            {data.def}
          </p>

          {/* Related term chip */}
          {data.also && GLOSSARY_LOOKUP[data.also] && (
            <div className="px-4 pb-3">
              <span className="text-[9px] uppercase tracking-wider font-semibold" style={{ color: "rgba(168,213,181,0.4)" }}>See also: </span>
              <button
                className="text-[10px] font-semibold cursor-pointer transition-colors"
                style={{ color: "rgba(168,213,181,0.7)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#a8d5b5"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(168,213,181,0.7)"; }}
                onClick={() => {
                  // Swap to the related term inline — no navigation
                  setOpen(false);
                  // Small delay so the close animation doesn't conflict
                  setTimeout(() => {
                    const el = document.querySelector(`[data-glossary-term="${CSS.escape(data.also!)}"]`);
                    if (el) (el as HTMLElement).click();
                  }, 80);
                }}
              >
                {data.also}
              </button>
            </div>
          )}

          {/* Footer link */}
          <div
            className="flex items-center justify-between px-4 py-2.5 rounded-b-xl"
            style={{ borderTop: "1px solid rgba(168,213,181,0.1)", background: "color-mix(in srgb, #000 15%, transparent)" }}
          >
            <Link
              to={`/glossary?term=${data.slug}`}
              className="inline-flex items-center gap-1 text-[10px] font-semibold transition-colors"
              style={{ color: "rgba(168,213,181,0.6)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#a8d5b5"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(168,213,181,0.6)"; }}
              onClick={() => setOpen(false)}
            >
              Full glossary entry
              <i className="ri-arrow-right-line text-[10px]" />
            </Link>
            <span className="text-[9px]" style={{ color: "rgba(168,213,181,0.25)" }}>Esc to close</span>
          </div>
        </div>
      )}

      {/* Hidden anchor for "see also" cross-linking */}
      <span data-glossary-term={term} className="sr-only" aria-hidden="true" />
    </span>
  );
}
