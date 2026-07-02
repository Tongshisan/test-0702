import { useState } from "react";
import { FUSE_TYPES } from "@/pages/cable-checker/cableData";
import type { ManufacturerFuseData } from "@/pages/cable-checker/cableData";
import { usePalette } from "@/hooks/usePalette";
import { hexAlpha } from "@/lib/palette";

function CollapsibleSection({
  title,
  subtitle,
  icon,
  accentColor,
  defaultOpen = false,
  children,
}: {
  title: string;
  subtitle: string;
  icon: string;
  accentColor: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="mt-4 border rounded-2xl overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-5 py-4 hover:bg-[var(--color-surface-subtle)] transition-colors cursor-pointer text-left"
      >
        <div
          className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: hexAlpha(accentColor, 0.12) }}
        >
          <i className={`${icon} text-sm`} style={{ color: accentColor }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{title}</p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{subtitle}</p>
        </div>
        <i className={`${open ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} flex-shrink-0 text-sm`} style={{ color: "var(--color-ink-faint)" }} />
      </button>
      {open && <div className="border-t" style={{ borderColor: "var(--color-surface-border)" }}>{children}</div>}
    </div>
  );
}

export default function CableEducationPanels() {
  const palette = usePalette();
  const build = palette.build;
  const learn = palette.learn;

  return (
    <div className="mt-8">
      <div className="flex items-center gap-2 mb-4">
        <div className="flex-1 h-px bg-[var(--color-surface)]" />
        <span className="text-[9px] font-bold uppercase tracking-widest text-[var(--color-ink-muted)] px-2">Learn more</span>
        <div className="flex-1 h-px bg-[var(--color-surface)]" />
      </div>

      {/* ── Fuse type education ── */}
      <CollapsibleSection
        title="Fuse Types Explained"
        subtitle="Blade, MIDI, Mega, ANL, Class T, circuit breakers — which to use and when"
        icon="ri-book-open-line"
        accentColor={build}
      >
        <div className="px-5 py-5">
          <p className="text-[10px] leading-relaxed mb-5 text-[var(--color-ink-secondary)]">
            Choosing the right fuse type is just as important as choosing the right rating. The wrong fuse type can fail to clear a fault safely — especially on lithium systems where short-circuit currents can be enormous.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FUSE_TYPES.map((ft: ManufacturerFuseData) => (
              <div key={ft.type} className="rounded-xl border border-[var(--color-surface-border)] bg-[var(--color-surface)] p-4">
                <div className="flex items-start gap-3 mb-3">
                  <div
                    className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: hexAlpha(build, 0.10), border: `1px solid ${hexAlpha(build, 0.20)}` }}
                  >
                    <i className={`${ft.icon} text-sm`} style={{ color: build }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-xs font-bold text-[var(--color-ink-primary)]">{ft.type}</p>
                      <span className="text-[9px] px-2 py-0.5 rounded-full font-semibold bg-[var(--color-surface)] text-[var(--color-ink-secondary)]">{ft.ampRange}</span>
                    </div>
                    <p className="text-[10px] mt-1 leading-relaxed text-[var(--color-ink-secondary)]">{ft.whenToUse}</p>
                  </div>
                </div>
                <div className="space-y-2">
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-widest mb-1.5 text-[var(--color-ink-muted)]">Advantages</p>
                    <ul className="space-y-1">
                      {ft.pros.map((pro) => (
                        <li key={pro} className="flex items-start gap-1.5">
                          <i className="ri-check-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: learn }} />
                          <span className="text-[10px] leading-snug text-[var(--color-ink-secondary)]">{pro}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-lg px-3 py-2.5">
                    <p className="text-[9px] font-bold text-[var(--color-danger)] uppercase tracking-widest mb-1">Caution</p>
                    <p className="text-[10px] text-[var(--color-danger)]/70 leading-relaxed">{ft.caution}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CollapsibleSection>

      {/* ── Fuse quality & standards ── */}
      <CollapsibleSection
        title="Fuse Quality & Standards"
        subtitle="Not all fuses are equal — cheap fuses can fail to clear a fault with catastrophic results"
        icon="ri-error-warning-line"
        accentColor="#dc2626"
      >
        <div className="px-5 py-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { std: "UL 248", region: "USA / North America", icon: "ri-flag-line", desc: "Underwriters Laboratories fuse testing standard. UL 248-15 covers Class T fuses specifically. Look for the UL mark on the fuse body or packaging." },
              { std: "IEC 60269", region: "International / Europe", icon: "ri-earth-line", desc: "International Electrotechnical Commission standard for low-voltage fuses. Widely adopted in Europe, Asia, and Australia." },
              { std: "AS/NZS 60269", region: "Australia / New Zealand", icon: "ri-map-pin-line", desc: "Australian adoption of IEC 60269. Required for electrical installations in Australia and New Zealand." },
            ].map((s) => (
              <div key={s.std} className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl p-3.5">
                <div className="flex items-center gap-2 mb-2">
                  <i className={`${s.icon} text-sm`} style={{ color: build }} />
                  <div>
                    <p className="text-xs font-bold text-[var(--color-ink-primary)]">{s.std}</p>
                    <p className="text-[9px] text-[var(--color-ink-muted)]">{s.region}</p>
                  </div>
                </div>
                <p className="text-[10px] leading-relaxed text-[var(--color-ink-secondary)]">{s.desc}</p>
              </div>
            ))}
          </div>

          <div className="bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <i className="ri-error-warning-line text-[var(--color-danger)] text-sm" />
              <p className="text-xs font-bold text-[var(--color-danger)]">The Cheap Fuse Problem</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { title: "Counterfeit Class T fuses", desc: "Class T fuses from unknown brands on eBay or AliExpress may look identical to genuine Littelfuse KLKD fuses but have a fraction of the interrupt rating. A genuine Class T fuse clears 20,000A+ in microseconds. A counterfeit may arc and weld closed at 2,000A." },
                { title: "Undersized Mega fuse holders", desc: "The fuse holder matters as much as the fuse. Cheap Mega fuse holders have thin contact plates that arc and overheat at high current. The holder can melt or catch fire even if the fuse itself is genuine." },
                { title: "Blade fuses in high-current runs", desc: "Blade fuses (ATO/ATC) are rated for low-current branch circuits. Using a 40A blade fuse on a cable that could carry 100A in a fault is dangerous — the blade fuse housing can melt before the element blows." },
                { title: "Wrong voltage rating", desc: "DC circuit breakers must be rated for DC voltage — not AC. A 240V AC breaker is NOT suitable for a 12V DC circuit. DC arcs are much harder to extinguish than AC arcs." },
              ].map((item) => (
                <div key={item.title} className="bg-[var(--color-card)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]/50 rounded-lg p-3">
                  <p className="text-[10px] font-bold text-[var(--color-danger)] mb-1">{item.title}</p>
                  <p className="text-[10px] text-[var(--color-danger)]/60 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl p-4" style={{ background: hexAlpha(learn, 0.08), border: `1px solid ${hexAlpha(learn, 0.20)}` }}>
            <div className="flex items-center gap-2 mb-2">
              <i className="ri-checkbox-circle-line text-sm" style={{ color: learn }} />
              <p className="text-xs font-bold" style={{ color: learn }}>Trusted Fuse Brands</p>
            </div>
            <p className="text-[10px] leading-relaxed mb-3" style={{ color: learn, opacity: 0.75 }}>
              Buy fuses from these manufacturers — they publish datasheets with interrupt ratings and are independently tested:
            </p>
            <div className="flex flex-wrap gap-2">
              {["Littelfuse", "Bussmann (Eaton)", "Blue Sea Systems", "Narva", "Victron Energy", "REDARC", "Hella"].map((brand) => (
                <span
                  key={brand}
                  className="text-[10px] font-semibold px-2.5 py-1 rounded-full"
                  style={{ background: hexAlpha(learn, 0.12), color: learn, border: `1px solid ${hexAlpha(learn, 0.25)}` }}
                >
                  {brand}
                </span>
              ))}
            </div>
          </div>
        </div>
      </CollapsibleSection>

      {/* ── Cable quality & standards ── */}
      <CollapsibleSection
        title="Cable Quality, Standards & What to Avoid"
        subtitle="CCA cable, welding cable, jumper leads — and why they're dangerous for DC wiring"
        icon="ri-alert-line"
        accentColor="#78716c"
      >
        <div className="px-5 py-5 space-y-4">
          <div className="bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <i className="ri-error-warning-line text-[var(--color-danger)] text-sm" />
              <p className="text-xs font-bold text-[var(--color-danger)]">Welding, Jumper &amp; CCA Cable Warning</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { title: "Welding & Jumper Cable", body: "Often advertised with very high amp ratings (e.g. 400A, 600A). These ratings are for short-duration, intermittent use only — not continuous DC loads. Using them for permanent DC wiring is a fire risk." },
                { title: "CCA (Copper Clad Aluminium)", body: "Looks identical to pure copper cable but has an aluminium core with only a thin copper coating. Aluminium has roughly 60% of copper's conductivity — meaning a CCA cable runs significantly hotter and drops more voltage for the same size." },
                { title: "How to Spot CCA", body: "CCA is very common on eBay, Amazon, and AliExpress. Signs: price is suspiciously low, the cable is unusually light for its size, the cut end shows a silver/grey core rather than orange copper." },
              ].map((item) => (
                <div key={item.title} className="bg-[var(--color-card)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]/50 rounded-lg p-3">
                  <p className="text-[10px] font-bold text-[var(--color-danger)] mb-1">{item.title}</p>
                  <p className="text-[10px] text-[var(--color-danger)]/60 leading-relaxed">{item.body}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl p-4">
            <p className="text-[9px] font-bold uppercase tracking-widest mb-3 text-[var(--color-ink-muted)]">Cable Insulation Types</p>
            <div className="space-y-2">
              {[
                { type: "PVC", note: "Standard, affordable. Rated to 70°C. Not ideal for engine bays or marine use. This tool uses PVC ratings as the baseline." },
                { type: "XLPE / TFX", note: "Cross-linked polyethylene. Rated to 90°C. ~20% more ampacity than PVC for the same size. Recommended for most van and cabin builds." },
                { type: "LSZH", note: "Low Smoke Zero Halogen. Preferred in enclosed spaces — emits far less toxic gas if it burns. Same temp rating as XLPE." },
                { type: "Tinned marine", note: "Copper strands individually tinned. Essential for marine and coastal environments — resists corrosion from salt and moisture." },
                { type: "Silicone", note: "Rated to 180°C+. Used in engine bays and high-heat environments. Very flexible. More expensive." },
              ].map(({ type, note }) => (
                <div key={type} className="flex items-start gap-2">
                  <span className="text-[9px] font-bold w-20 flex-shrink-0 mt-0.5" style={{ color: build }}>{type}</span>
                  <span className="text-[10px] leading-snug text-[var(--color-ink-secondary)]">{note}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[var(--color-surface)] border border-[var(--color-surface-border)] rounded-xl p-4">
            <p className="text-[9px] font-bold uppercase tracking-widest mb-3 text-[var(--color-ink-muted)]">Cable Standards by Region</p>
            <div className="space-y-2">
              {[
                { std: "AS/NZS 3008.1", region: "Australia / NZ", note: "Primary standard for cable sizing. This tool's ampacity tables are derived from AS/NZS 3008.1 Table 7 and Table 10 for single-core PVC and XLPE cables at 30°C ambient." },
                { std: "IEC 60228", region: "International / EU", note: "Defines conductor cross-sections (mm²) used globally. Ampacity references IEC 60364-5-52 for installation method derating factors." },
                { std: "ABYC E-11", region: "Marine (USA)", note: "American Boat and Yacht Council standard. More conservative than land standards — requires tinned copper and stricter fuse placement within 7 inches (178mm) of the battery." },
                { std: "NEC 310.16 / 310.17", region: "USA (land)", note: "National Electrical Code. Ampacities differ from IEC/AS/NZS due to different temperature ratings and installation assumptions. This tool shows IEC-derived values; consult NEC tables for US installations." },
                { std: "BS 7671", region: "UK", note: "IET Wiring Regulations. Based on IEC 60364 but with UK-specific amendments for installation methods and protective device coordination." },
              ].map(({ std, region, note }) => (
                <div key={std} className="flex items-start gap-2">
                  <div className="flex-shrink-0 mt-0.5 w-28">
                    <span className="text-[9px] font-bold block" style={{ color: build }}>{std}</span>
                    <span className="text-[8px] text-[var(--color-ink-muted)]">{region}</span>
                  </div>
                  <span className="text-[10px] leading-snug text-[var(--color-ink-secondary)]">{note}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </CollapsibleSection>

      {/* ── Footer disclaimer — redesigned ── */}
      <div className="mt-6 rounded-2xl overflow-hidden border border-[var(--color-surface-border)]">
        {/* How calculated */}
        <div className="bg-[var(--color-surface)] px-5 py-4 border-b border-[var(--color-surface-border)]">
          <div className="flex items-start gap-3">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[var(--color-surface)] flex-shrink-0 mt-0.5">
              <i className="ri-calculator-line text-sm text-[var(--color-ink-secondary)]" />
            </div>
            <div>
              <p className="text-xs font-bold mb-1 text-[var(--color-ink-primary)]">How these numbers are calculated</p>
              <p className="text-[10px] leading-relaxed text-[var(--color-ink-secondary)]">
                Cable ampacity ratings are based on <strong className="text-[var(--color-ink-secondary)]">AS/NZS 3008.1</strong> Table 7 (PVC, 70°C) and Table 10 (XLPE, 90°C) for single-core copper conductors at 30°C ambient. Installation method derating factors are derived from <strong className="text-[var(--color-ink-secondary)]">AS/NZS 3008.1 Table 22</strong> and <strong className="text-[var(--color-ink-secondary)]">IEC 60364-5-52 Table B.52.17</strong>. Fuse sizing follows the 125% continuous current rule per <strong className="text-[var(--color-ink-secondary)]">AS/NZS 3000 Clause 2.5.3</strong> and <strong className="text-[var(--color-ink-secondary)]">IEC 60364-4-43</strong>. Voltage drop is calculated using V = I × R over the full circuit length, with a 3% limit for lithium systems and 2.5% for AGM/lead-acid. <strong className="text-[var(--color-ink-secondary)]">Note:</strong> NEC 310.16 (USA) uses different ampacity values — consult a licensed electrician for US-specific installations.
              </p>
            </div>
          </div>
        </div>
        {/* Disclaimer */}
        <div className="bg-[var(--color-card)] px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: hexAlpha(build, 0.10) }}>
              <i className="ri-shield-check-line text-sm" style={{ color: build }} />
            </div>
            <div>
              <p className="text-xs font-bold mb-1 text-[var(--color-ink-primary)]">Important disclaimer</p>
              <p className="text-[10px] leading-relaxed text-[var(--color-ink-secondary)]">
                These results are a <strong className="text-[var(--color-ink-secondary)]">guide only</strong> based on standard electrical engineering principles. They are not a substitute for advice from a qualified auto-electrician, marine electrician, or licensed electrical contractor. Factors specific to your installation — including ambient temperature, cable routing, bundling, local wiring regulations, and the specific characteristics of your equipment — may require different sizing. <strong className="text-[var(--color-ink-secondary)]">High-current DC wiring carries a real risk of fire if incorrectly sized or installed.</strong> Always have your wiring checked by a qualified professional before use.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
